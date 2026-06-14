-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0001 Schema
-- SaaS that lets many stokvel clubs manage members, goals,
-- contributions, penalties, events and operations.
-- Design goal: minimum tables, elegant multi-tenant architecture.
-- Tenant boundary = club_id on every domain table.
-- Idempotent: safe to re-run (manual SQL editor + Supabase migrations).
-- ════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── generic updated_at trigger ─────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── member_roles (RBAC lookup) ─────────────────────────────────
-- Access roles that drive row-level security. Kept tiny on purpose.
create table if not exists public.member_roles (
  id          text primary key,           -- 'member' | 'admin'
  label       text not null,
  description text,
  rank        int  not null default 0     -- higher = more power
);

-- ── clubs (the tenant) ─────────────────────────────────────────
create table if not exists public.clubs (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null,
  slug                text unique,
  vision              text,
  mission             text,
  constitution        text,                 -- markdown text or a storage URL
  -- Bank account (required by Ozow EFT when enabled). No card data, ever.
  bank_account_name   text,
  bank_name           text,
  bank_account_number text,
  bank_branch_code    text,
  default_currency    text not null default 'ZAR',
  active_date         date default current_date,
  -- { "email": true, "sms": false, "reminders_days_before": 3, "penalty_notices": true }
  notification_settings jsonb not null default '{"email":true,"sms":false,"reminders_days_before":3,"penalty_notices":true}'::jsonb,
  setup_completed     boolean not null default false,
  setup_completed_at  timestamptz,
  created_by          uuid references auth.users(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create or replace trigger trg_clubs_updated before update on public.clubs
  for each row execute function public.set_updated_at();

-- ── members (membership = auth user linked to a club + access role) ──
create table if not exists public.members (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs(id) on delete cascade,
  auth_user_id  uuid references auth.users(id) on delete set null, -- null until invite accepted
  role          text not null default 'member' references public.member_roles(id),
  society_role  text default 'Member',      -- Chairperson, Treasurer, Secretary, Member...
  first_name    text not null,
  last_name     text,
  email         text,
  phone         text,
  id_number     text,
  status        text not null default 'active'
                check (status in ('invited','active','suspended','exited')),
  join_date     date default current_date,
  exit_date     date,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (club_id, auth_user_id)
);
create index if not exists idx_members_club   on public.members(club_id);
create index if not exists idx_members_user   on public.members(auth_user_id);
create index if not exists idx_members_email  on public.members(lower(email));
create or replace trigger trg_members_updated before update on public.members
  for each row execute function public.set_updated_at();

-- ── member_beneficiaries ───────────────────────────────────────
create table if not exists public.member_beneficiaries (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null references public.clubs(id) on delete cascade, -- denormalised for RLS
  member_id       uuid not null references public.members(id) on delete cascade,
  full_name       text not null,
  relationship    text,
  phone           text,
  email           text,
  additional_info text,
  created_at      timestamptz not null default now()
);
create index if not exists idx_beneficiaries_member on public.member_beneficiaries(member_id);
create index if not exists idx_beneficiaries_club   on public.member_beneficiaries(club_id);

-- ── club_goals (drives contributions + penalties) ──────────────
create table if not exists public.club_goals (
  id                    uuid primary key default gen_random_uuid(),
  club_id               uuid not null references public.clubs(id) on delete cascade,
  name                  text not null,
  description           text,
  frequency             text not null check (frequency in ('weekly','monthly','yearly')),
  contribution_amount   numeric(12,2) not null default 0,    -- per member, per period
  increment_amount      numeric(12,2) not null default 0,    -- added every increment_period_years
  increment_period_years int not null default 0,
  due_day               int,            -- weekly: 1-7 (Mon-Sun) | monthly: 1-31
  due_month             int,            -- yearly only: 1-12
  start_date            date not null default current_date,
  end_date              date,
  -- penalties for late payment
  penalty_type          text not null default 'flat' check (penalty_type in ('flat','percent','none')),
  penalty_amount        numeric(12,2) not null default 0,
  penalty_grace_days    int not null default 0,
  -- proof of payment: 'none' | 'attachment' (POP upload) | 'api' (Ozow EFT)
  proof_mode            text not null default 'attachment' check (proof_mode in ('none','attachment','api')),
  status                text not null default 'active' check (status in ('draft','active','closed')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index if not exists idx_goals_club on public.club_goals(club_id);
create or replace trigger trg_goals_updated before update on public.club_goals
  for each row execute function public.set_updated_at();

-- ── club_contributions (per member, per goal, per period) ──────
create table if not exists public.club_contributions (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null references public.clubs(id) on delete cascade,
  goal_id        uuid not null references public.club_goals(id) on delete cascade,
  member_id      uuid not null references public.members(id) on delete cascade,
  period_label   text not null,             -- e.g. '2026-06', '2026-W24', '2026'
  period_start   date not null,
  due_date       date not null,
  amount_due     numeric(12,2) not null default 0,
  amount_paid    numeric(12,2) not null default 0,
  paid_at        timestamptz,
  is_advance     boolean not null default false,   -- paid ahead of the due period
  status         text not null default 'pending'
                 check (status in ('pending','partial','paid','late','waived')),
  payment_method text check (payment_method in ('eft','ozow','pop','cash','other')),
  pop_url        text,                       -- storage path of proof-of-payment file
  pop_uploaded_at timestamptz,
  reference      text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (goal_id, member_id, period_label)
);
create index if not exists idx_contrib_club   on public.club_contributions(club_id);
create index if not exists idx_contrib_member on public.club_contributions(member_id);
create index if not exists idx_contrib_goal   on public.club_contributions(goal_id);
create index if not exists idx_contrib_status on public.club_contributions(status);
create or replace trigger trg_contrib_updated before update on public.club_contributions
  for each row execute function public.set_updated_at();

-- ── club_penalties (recorded separately from contributions) ────
create table if not exists public.club_penalties (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null references public.clubs(id) on delete cascade,
  member_id       uuid not null references public.members(id) on delete cascade,
  goal_id         uuid references public.club_goals(id) on delete set null,
  contribution_id uuid references public.club_contributions(id) on delete set null,
  reason          text not null default 'Late payment',
  amount          numeric(12,2) not null default 0,
  status          text not null default 'outstanding' check (status in ('outstanding','paid','waived')),
  incurred_date   date not null default current_date,
  resolved_date   date,
  notes           text,
  created_at      timestamptz not null default now(),
  -- one auto-penalty per contribution
  unique (contribution_id)
);
create index if not exists idx_penalty_club   on public.club_penalties(club_id);
create index if not exists idx_penalty_member on public.club_penalties(member_id);

-- ── club_deductions (record-keeping only; real money moves outside app) ──
create table if not exists public.club_deductions (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs(id) on delete cascade,
  member_id     uuid references public.members(id) on delete set null, -- null = club-level
  category      text,                       -- 'bank charges','admin fee','payout',...
  description   text,
  amount        numeric(12,2) not null default 0,
  deduction_date date not null default current_date,
  recorded_by   uuid references public.members(id) on delete set null,
  notes         text,
  created_at    timestamptz not null default now()
);
create index if not exists idx_deduction_club on public.club_deductions(club_id);

-- ── club_event_types (global defaults + per-club custom) ───────
create table if not exists public.club_event_types (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid references public.clubs(id) on delete cascade, -- null = global default
  name        text not null,
  icon        text,
  color       text,
  is_default  boolean not null default false
);
create index if not exists idx_event_types_club on public.club_event_types(club_id);
-- unique global default names so the seed in 0005 stays idempotent
create unique index if not exists uq_event_types_default_name
  on public.club_event_types(name) where club_id is null;

-- ── club_events ────────────────────────────────────────────────
create table if not exists public.club_events (
  id                   uuid primary key default gen_random_uuid(),
  club_id              uuid not null references public.clubs(id) on delete cascade,
  event_type_id        uuid references public.club_event_types(id) on delete set null,
  title                text not null,
  description          text,
  status               text not null default 'planned'
                       check (status in ('planned','unplanned','completed','cancelled')),
  event_date           date,
  location             text,
  beneficiary_member_id uuid references public.members(id) on delete set null,
  amount_pledged       numeric(12,2) default 0,
  amount_disbursed     numeric(12,2) default 0,
  what_went_well       text,
  lessons_learned      text,
  created_by           uuid references public.members(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists idx_events_club on public.club_events(club_id);
create or replace trigger trg_events_updated before update on public.club_events
  for each row execute function public.set_updated_at();

-- ── club_operations (meetings: agenda, attendance, minutes) ────
create table if not exists public.club_operations (
  id               uuid primary key default gen_random_uuid(),
  club_id          uuid not null references public.clubs(id) on delete cascade,
  title            text not null default 'Club meeting',
  meeting_date     date,
  location         text,
  agenda           text,
  attendance       jsonb not null default '[]'::jsonb,  -- array of member_id present
  minutes          text,
  ai_summary       text,                                -- DeepSeek summary (optional)
  next_meeting_date date,
  created_by       uuid references public.members(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists idx_operations_club on public.club_operations(club_id);
create or replace trigger trg_operations_updated before update on public.club_operations
  for each row execute function public.set_updated_at();
