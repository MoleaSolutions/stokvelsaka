-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0012 Notifications log (Loops delivery audit + dedupe)
-- One row per notification attempt. Written only by Edge Functions
-- (service-role bypasses RLS); club admins may READ their own history.
-- The unique dedupe_key makes the scheduled reminder job idempotent.
-- ════════════════════════════════════════════════════════════════

create table if not exists public.notification_log (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs(id) on delete cascade,
  member_id    uuid references public.members(id) on delete set null,
  channel      text not null default 'email' check (channel in ('email','sms')),
  kind         text not null check (kind in ('invite','reminder','overdue','penalty','meeting')),
  ref_id       uuid,                       -- the contribution / penalty / event this concerns
  dedupe_key   text,                       -- idempotency, e.g. 'overdue:<contribution_id>'
  recipient    text,                       -- the email/phone actually used
  status       text not null default 'sent' check (status in ('sent','skipped','failed')),
  provider_id  text,                       -- Loops message id
  error        text,
  sent_at      timestamptz not null default now()
);

-- One successful/attempted send per dedupe_key (NULLs are exempt).
create unique index if not exists notification_log_dedupe
  on public.notification_log (dedupe_key) where dedupe_key is not null;

create index if not exists notification_log_club_idx
  on public.notification_log (club_id, sent_at desc);

alter table public.notification_log enable row level security;

-- Read-only for club admins. No insert/update/delete policy => clients can't
-- write; Edge Functions use the service-role key, which bypasses RLS.
drop policy if exists notification_log_read on public.notification_log;
create policy notification_log_read on public.notification_log for select to authenticated
using ( public.is_club_admin(club_id) );

-- ════════════════════════════════════════════════════════════════
-- Scheduling the reminder sweep (run once, after the function is deployed)
-- ----------------------------------------------------------------
-- Requires the pg_cron and pg_net extensions (Database → Extensions).
-- Replace <PROJECT_REF> and the secret to match your deploy, then run:
--
--   select cron.schedule(
--     'stokvelsaka-send-reminders',
--     '0 7 * * *',                              -- 07:00 UTC daily
--     $$
--     select net.http_post(
--       url     := 'https://<PROJECT_REF>.functions.supabase.co/send-reminders',
--       headers := jsonb_build_object(
--                    'Content-Type', 'application/json',
--                    'x-cron-secret', '<CRON_SECRET>'),
--       body    := '{}'::jsonb
--     );
--     $$
--   );
--
-- Alternatively, configure a Supabase Scheduled Function in the dashboard.
-- ════════════════════════════════════════════════════════════════
