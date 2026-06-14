-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0003 Row-Level Security (RBAC)
-- Two access roles: 'member' (read club data, manage own profile/POP)
-- and 'admin' (full management of the club). Tenant isolation is by
-- club_id, enforced through the SECURITY DEFINER helpers in 0002.
-- Idempotent: each policy is dropped (if present) before being created.
-- ════════════════════════════════════════════════════════════════

alter table public.member_roles          enable row level security;
alter table public.clubs                  enable row level security;
alter table public.members                enable row level security;
alter table public.member_beneficiaries   enable row level security;
alter table public.club_goals             enable row level security;
alter table public.club_contributions     enable row level security;
alter table public.club_penalties         enable row level security;
alter table public.club_deductions        enable row level security;
alter table public.club_event_types       enable row level security;
alter table public.club_events            enable row level security;
alter table public.club_operations        enable row level security;

-- ── member_roles (read-only lookup) ────────────────────────────
drop policy if exists mr_read on public.member_roles;
create policy mr_read on public.member_roles for select to authenticated using (true);

-- ── clubs ──────────────────────────────────────────────────────
drop policy if exists clubs_read   on public.clubs;
drop policy if exists clubs_update on public.clubs;
drop policy if exists clubs_delete on public.clubs;
create policy clubs_read   on public.clubs for select to authenticated using (public.is_club_member(id));
create policy clubs_update on public.clubs for update to authenticated using (public.is_club_admin(id)) with check (public.is_club_admin(id));
create policy clubs_delete on public.clubs for delete to authenticated using (public.is_club_admin(id));
-- (creation is done through public.create_club RPC, which is SECURITY DEFINER)

-- ── members ────────────────────────────────────────────────────
drop policy if exists members_read   on public.members;
drop policy if exists members_insert on public.members;
drop policy if exists members_update on public.members;
drop policy if exists members_delete on public.members;
create policy members_read on public.members for select to authenticated
  using (public.is_club_member(club_id) or auth_user_id = auth.uid());
create policy members_insert on public.members for insert to authenticated
  with check (public.is_club_admin(club_id));
create policy members_update on public.members for update to authenticated
  using (public.is_club_admin(club_id) or auth_user_id = auth.uid())
  with check (public.is_club_admin(club_id) or auth_user_id = auth.uid());
create policy members_delete on public.members for delete to authenticated
  using (public.is_club_admin(club_id));

-- ── member_beneficiaries (admin or the member themselves) ──────
drop policy if exists ben_read  on public.member_beneficiaries;
drop policy if exists ben_write on public.member_beneficiaries;
create policy ben_read on public.member_beneficiaries for select to authenticated
  using (public.is_club_member(club_id));
create policy ben_write on public.member_beneficiaries for all to authenticated
  using (public.is_club_admin(club_id) or member_id = public.current_member_id(club_id))
  with check (public.is_club_admin(club_id) or member_id = public.current_member_id(club_id));

-- ── club_goals ─────────────────────────────────────────────────
drop policy if exists goals_read  on public.club_goals;
drop policy if exists goals_write on public.club_goals;
create policy goals_read  on public.club_goals for select to authenticated using (public.is_club_member(club_id));
create policy goals_write on public.club_goals for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));

-- ── club_contributions (admins manage; members may update own, e.g. POP) ──
drop policy if exists contrib_read        on public.club_contributions;
drop policy if exists contrib_admin       on public.club_contributions;
drop policy if exists contrib_self_update on public.club_contributions;
create policy contrib_read   on public.club_contributions for select to authenticated using (public.is_club_member(club_id));
create policy contrib_admin  on public.club_contributions for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));
create policy contrib_self_update on public.club_contributions for update to authenticated
  using (member_id = public.current_member_id(club_id))
  with check (member_id = public.current_member_id(club_id));

-- ── club_penalties ─────────────────────────────────────────────
drop policy if exists pen_read  on public.club_penalties;
drop policy if exists pen_write on public.club_penalties;
create policy pen_read  on public.club_penalties for select to authenticated using (public.is_club_member(club_id));
create policy pen_write on public.club_penalties for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));

-- ── club_deductions ────────────────────────────────────────────
drop policy if exists ded_read  on public.club_deductions;
drop policy if exists ded_write on public.club_deductions;
create policy ded_read  on public.club_deductions for select to authenticated using (public.is_club_member(club_id));
create policy ded_write on public.club_deductions for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));

-- ── club_event_types (global defaults readable; custom managed by admins) ──
drop policy if exists etype_read  on public.club_event_types;
drop policy if exists etype_write on public.club_event_types;
create policy etype_read  on public.club_event_types for select to authenticated
  using (club_id is null or public.is_club_member(club_id));
create policy etype_write on public.club_event_types for all to authenticated
  using (club_id is not null and public.is_club_admin(club_id))
  with check (club_id is not null and public.is_club_admin(club_id));

-- ── club_events ────────────────────────────────────────────────
drop policy if exists events_read  on public.club_events;
drop policy if exists events_write on public.club_events;
create policy events_read  on public.club_events for select to authenticated using (public.is_club_member(club_id));
create policy events_write on public.club_events for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));

-- ── club_operations ────────────────────────────────────────────
drop policy if exists ops_read  on public.club_operations;
drop policy if exists ops_write on public.club_operations;
create policy ops_read  on public.club_operations for select to authenticated using (public.is_club_member(club_id));
create policy ops_write on public.club_operations for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));
