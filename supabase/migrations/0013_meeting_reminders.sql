-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0013 Meeting reminders
-- Adds an optional join/details link to meetings and registers the
-- new 'meeting_reminder' notification kind in the audit log.
-- ════════════════════════════════════════════════════════════════

-- A meeting link (video call URL, maps link, etc.) used in reminder emails.
alter table public.club_operations add column if not exists meeting_link text;

-- Allow 'meeting_reminder' in the notification_log kind check (drop + re-add
-- so this file is safe to re-run).
alter table public.notification_log drop constraint if exists notification_log_kind_check;
alter table public.notification_log add constraint notification_log_kind_check
  check (kind in ('invite','reminder','overdue','penalty','meeting','meeting_reminder'));
