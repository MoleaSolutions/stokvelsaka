-- ════════════════════════════════════════════════════════════════════════
-- Stokvelsaka — Loops + Club logo setup (migrations 0011–0013)
-- ────────────────────────────────────────────────────────────────────────
-- HOW TO RUN: Supabase Dashboard → SQL Editor → New query → paste this whole
-- file → Run. It is idempotent (safe to run more than once).
--
-- If you use the Supabase CLI instead, you don't need this file — just run
--   supabase db push
-- which applies supabase/migrations/0011–0013 automatically.
--
-- This script does NOT set secrets, deploy Edge Functions, or schedule the
-- reminder job — those are CLI/dashboard steps (see the notes at the bottom).
-- ════════════════════════════════════════════════════════════════════════

begin;

-- ──────────────────────────────────────────────────────────────────────
-- 0011 · Club logo (per-club branding)
-- ──────────────────────────────────────────────────────────────────────
alter table public.clubs add column if not exists logo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'club-logos', 'club-logos', true, 2097152,
  array['image/png','image/jpeg','image/webp','image/svg+xml']
)
on conflict (id) do nothing;

drop policy if exists club_logos_read   on storage.objects;
drop policy if exists club_logos_insert on storage.objects;
drop policy if exists club_logos_update on storage.objects;
drop policy if exists club_logos_delete on storage.objects;

create policy club_logos_read on storage.objects for select to public
using ( bucket_id = 'club-logos' );

create policy club_logos_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'club-logos'
  and public.is_club_admin( ((storage.foldername(name))[1])::uuid )
);
create policy club_logos_update on storage.objects for update to authenticated
using (
  bucket_id = 'club-logos'
  and public.is_club_admin( ((storage.foldername(name))[1])::uuid )
);
create policy club_logos_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'club-logos'
  and public.is_club_admin( ((storage.foldername(name))[1])::uuid )
);

-- ──────────────────────────────────────────────────────────────────────
-- 0012 · Notifications log (Loops delivery audit + dedupe)
-- ──────────────────────────────────────────────────────────────────────
create table if not exists public.notification_log (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs(id) on delete cascade,
  member_id    uuid references public.members(id) on delete set null,
  channel      text not null default 'email' check (channel in ('email','sms')),
  kind         text not null check (kind in ('invite','reminder','overdue','penalty','meeting','meeting_reminder')),
  ref_id       uuid,
  dedupe_key   text,
  recipient    text,
  status       text not null default 'sent' check (status in ('sent','skipped','failed')),
  provider_id  text,
  error        text,
  sent_at      timestamptz not null default now()
);

create unique index if not exists notification_log_dedupe
  on public.notification_log (dedupe_key) where dedupe_key is not null;

create index if not exists notification_log_club_idx
  on public.notification_log (club_id, sent_at desc);

alter table public.notification_log enable row level security;

drop policy if exists notification_log_read on public.notification_log;
create policy notification_log_read on public.notification_log for select to authenticated
using ( public.is_club_admin(club_id) );

-- ──────────────────────────────────────────────────────────────────────
-- 0013 · Meeting reminders (meeting link + meeting_reminder kind)
-- ──────────────────────────────────────────────────────────────────────
alter table public.club_operations add column if not exists meeting_link text;

-- Upgrade the kind check on installs that created notification_log earlier
-- (when 'meeting_reminder' was not yet allowed).
alter table public.notification_log drop constraint if exists notification_log_kind_check;
alter table public.notification_log add constraint notification_log_kind_check
  check (kind in ('invite','reminder','overdue','penalty','meeting','meeting_reminder'));

commit;

-- ════════════════════════════════════════════════════════════════════════
-- AFTER the steps above + deploying the Edge Functions, schedule the daily
-- reminder sweep. Requires the pg_cron and pg_net extensions
-- (Dashboard → Database → Extensions → enable pg_cron and pg_net).
-- Replace <PROJECT_REF> and <CRON_SECRET>, then run this block on its own:
--
--   select cron.schedule(
--     'stokvelsaka-send-reminders',
--     '0 7 * * *',                              -- 07:00 UTC daily
--     $$
--     select net.http_post(
--       url     := 'https://<PROJECT_REF>.functions.supabase.co/send_reminder',
--       headers := jsonb_build_object(
--                    'Content-Type', 'application/json',
--                    'x-cron-secret', '<CRON_SECRET>'),
--       body    := '{}'::jsonb
--     );
--     $$
--   );
--
-- To inspect or remove later:
--   select * from cron.job;
--   select cron.unschedule('stokvelsaka-send-reminders');
-- ════════════════════════════════════════════════════════════════════════
