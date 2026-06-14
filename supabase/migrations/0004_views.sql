-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0004 Views
-- security_invoker = on ⇒ RLS of the querying user still applies.
-- Pricing is derived from active member count (no extra table):
--   ≤ 19 members  → free      R0/month
--   20–40 members → standard  R299/month
--   41+ members   → pro       R599/month
-- ════════════════════════════════════════════════════════════════

create or replace view public.club_billing
with (security_invoker = on) as
select
  c.id as club_id,
  c.name,
  count(m.*) filter (where m.status = 'active') as active_members,
  case
    when count(m.*) filter (where m.status = 'active') <= 19 then 'free'
    when count(m.*) filter (where m.status = 'active') <= 40 then 'standard'
    else 'pro'
  end as tier,
  case
    when count(m.*) filter (where m.status = 'active') <= 19 then 0
    when count(m.*) filter (where m.status = 'active') <= 40 then 299
    else 599
  end as monthly_price,
  'ZAR' as currency
from public.clubs c
left join public.members m on m.club_id = c.id
group by c.id, c.name;

-- Per-contribution computed status (lateness, balance, days overdue)
create or replace view public.v_contribution_status
with (security_invoker = on) as
select
  c.*,
  (c.amount_due - c.amount_paid) as balance,
  case
    when c.status = 'waived' then 'waived'
    when c.amount_due > 0 and c.amount_paid >= c.amount_due then 'paid'
    when c.amount_paid > 0 and c.amount_paid < c.amount_due then 'partial'
    when c.due_date < current_date and c.amount_paid < c.amount_due then 'overdue'
    else 'pending'
  end as computed_status,
  (c.due_date < current_date and c.amount_paid < c.amount_due and c.status <> 'waived') as is_overdue,
  greatest(0, current_date - c.due_date) as days_overdue
from public.club_contributions c;

-- Club money snapshot (expected vs collected vs outstanding) per club
create or replace view public.v_club_financials
with (security_invoker = on) as
select
  cl.id as club_id,
  coalesce(sum(c.amount_due), 0)                                   as total_expected,
  coalesce(sum(c.amount_paid), 0)                                  as total_collected,
  coalesce(sum(c.amount_due - c.amount_paid)
           filter (where c.amount_paid < c.amount_due and c.status <> 'waived'), 0) as total_outstanding,
  coalesce((select sum(p.amount) from public.club_penalties p
            where p.club_id = cl.id and p.status = 'outstanding'), 0) as penalties_outstanding,
  coalesce((select sum(d.amount) from public.club_deductions d
            where d.club_id = cl.id), 0)                            as total_deductions
from public.clubs cl
left join public.club_contributions c on c.club_id = cl.id
group by cl.id;
