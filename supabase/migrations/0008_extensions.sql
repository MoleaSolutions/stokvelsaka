-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0008 Payment extension requests
-- Members can request more time to pay a specific contribution. If an
-- admin approves, apply_penalties() will not penalise that row until the
-- extended date passes.
-- Idempotent: safe to re-run.
-- ════════════════════════════════════════════════════════════════

create table if not exists public.club_extension_requests (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null references public.clubs(id) on delete cascade,
  contribution_id uuid not null references public.club_contributions(id) on delete cascade,
  member_id       uuid not null references public.members(id) on delete cascade,
  requested_due_date date not null,
  reason          text,
  status          text not null default 'pending'
                  check (status in ('pending','approved','declined')),
  decided_by      uuid references public.members(id) on delete set null,
  decided_at      timestamptz,
  created_at      timestamptz not null default now(),
  -- one active request per contribution
  unique (contribution_id)
);
create index if not exists idx_ext_club    on public.club_extension_requests(club_id);
create index if not exists idx_ext_member  on public.club_extension_requests(member_id);
create index if not exists idx_ext_contrib on public.club_extension_requests(contribution_id);

alter table public.club_extension_requests enable row level security;

-- Members read club requests, create/update their OWN (while pending);
-- admins manage all (approve / decline).
drop policy if exists ext_read         on public.club_extension_requests;
drop policy if exists ext_self_write   on public.club_extension_requests;
drop policy if exists ext_admin_write  on public.club_extension_requests;
create policy ext_read on public.club_extension_requests for select to authenticated
  using (public.is_club_member(club_id));
create policy ext_self_write on public.club_extension_requests for all to authenticated
  using (member_id = public.current_member_id(club_id))
  with check (member_id = public.current_member_id(club_id));
create policy ext_admin_write on public.club_extension_requests for all to authenticated
  using (public.is_club_admin(club_id))
  with check (public.is_club_admin(club_id));

-- ── apply_penalties: respect approved, still-active extensions ──
create or replace function public.apply_penalties(p_club_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  r          record;
  v_amount   numeric(12,2);
  v_created  int := 0;
begin
  if not public.is_club_admin(p_club_id) then raise exception 'Only admins can apply penalties'; end if;

  for r in
    select c.*, g.penalty_type, g.penalty_amount, g.penalty_grace_days
    from public.club_contributions c
    join public.club_goals g on g.id = c.goal_id
    where c.club_id = p_club_id
      and c.amount_paid < c.amount_due
      and c.status <> 'waived'
      and (c.due_date + (g.penalty_grace_days || ' days')::interval) < current_date
      and g.penalty_type <> 'none'
      and not exists (select 1 from public.club_penalties p where p.contribution_id = c.id)
      -- skip rows with an approved extension that hasn't lapsed yet
      and not exists (
        select 1 from public.club_extension_requests er
        where er.contribution_id = c.id
          and er.status = 'approved'
          and er.requested_due_date >= current_date
      )
  loop
    v_amount := case r.penalty_type
                  when 'percent' then round(r.amount_due * r.penalty_amount / 100.0, 2)
                  else r.penalty_amount end;
    if v_amount > 0 then
      insert into public.club_penalties
        (club_id, member_id, goal_id, contribution_id, reason, amount, incurred_date)
      values
        (r.club_id, r.member_id, r.goal_id, r.id, 'Late payment', v_amount, current_date);
      update public.club_contributions set status = 'late' where id = r.id;
      v_created := v_created + 1;
    end if;
  end loop;

  return v_created;
end;
$$;
