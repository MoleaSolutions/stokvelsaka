-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0005 Seed (RBAC roles + default event types)
-- ════════════════════════════════════════════════════════════════

insert into public.member_roles (id, label, description, rank) values
  ('member', 'Member', 'Can view club data and manage their own profile, beneficiaries and proof of payment.', 10),
  ('admin',  'Administration', 'Full management of the club: members, goals, contributions, penalties, events and settings.', 100)
on conflict (id) do nothing;

-- Global default event types (club_id null = visible to every club)
insert into public.club_event_types (club_id, name, icon, color, is_default) values
  (null, 'Wedding',  'heart',      '#ec4899', true),
  (null, 'Funeral',  'flower',     '#64748b', true),
  (null, 'Party',    'party-popper','#f59e0b', true),
  (null, 'Social',   'users',      '#14b8a6', true),
  (null, 'Sharing',  'gift',       '#8b5cf6', true),
  (null, 'Birthday', 'cake',       '#f43f5e', true),
  (null, 'Meeting',  'calendar',   '#0ea5e9', true),
  (null, 'Payout',   'banknote',   '#10b981', true),
  (null, 'Year-end', 'sparkles',   '#eab308', true)
on conflict (name) where club_id is null do nothing;
