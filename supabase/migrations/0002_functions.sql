-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0002 Functions (RBAC helpers + contribution engine)
-- All access helpers are SECURITY DEFINER so RLS policies can call
-- them without recursing on the members table.
-- ════════════════════════════════════════════════════════════════

-- ── RBAC helpers ───────────────────────────────────────────────
create or replace function public.is_club_member(p_club_id uuid)
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.members m
    where m.club_id = p_club_id
      and m.auth_user_id = auth.uid()
      and m.status = 'active'
  );
$$;

create or replace function public.is_club_admin(p_club_id uuid)
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.members m
    where m.club_id = p_club_id
      and m.auth_user_id = auth.uid()
      and m.status = 'active'
      and m.role = 'admin'
  );
$$;

create or replace function public.current_member_id(p_club_id uuid)
returns uuid language sql security definer stable
set search_path = public as $$
  select m.id from public.members m
  where m.club_id = p_club_id and m.auth_user_id = auth.uid()
  limit 1;
$$;

-- ── Create a club and make the caller its admin (atomic) ───────
create or replace function public.create_club(
  p_name     text,
  p_currency text default 'ZAR',
  p_vision   text default null,
  p_mission  text default null
) returns public.clubs
language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_full  text;
  v_club  public.clubs;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  select email, coalesce(raw_user_meta_data->>'full_name', email)
    into v_email, v_full
  from auth.users where id = v_uid;

  insert into public.clubs (name, default_currency, vision, mission, created_by, active_date)
  values (p_name, coalesce(nullif(p_currency,''), 'ZAR'), p_vision, p_mission, v_uid, current_date)
  returning * into v_club;

  insert into public.members (club_id, auth_user_id, role, society_role, first_name, last_name, email, status, join_date)
  values (
    v_club.id, v_uid, 'admin', 'Chairperson',
    coalesce(nullif(split_part(v_full,' ',1),''), 'Admin'),
    nullif(regexp_replace(v_full, '^\S+\s*', ''), ''),
    v_email, 'active', current_date
  );

  return v_club;
end;
$$;

-- ── Attach any pending (invited) memberships to the caller ─────
-- Admins invite by email; this links those rows once the person signs up.
create or replace function public.link_pending_memberships()
returns integer language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_email text; v_count int;
begin
  if v_uid is null then return 0; end if;
  select email into v_email from auth.users where id = v_uid;

  update public.members
     set auth_user_id = v_uid,
         status = case when status = 'invited' then 'active' else status end
   where auth_user_id is null
     and lower(email) = lower(v_email);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ── Contribution engine ────────────────────────────────────────
-- Generates the per-member, per-period contribution rows implied by a
-- goal, from start_date up to one period beyond today (so members can
-- pay in advance). Idempotent: existing rows are left untouched.
create or replace function public.generate_contributions(p_goal_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  g            public.club_goals%rowtype;
  v_member     public.members%rowtype;
  v_period     date;
  v_horizon    date;
  v_step       interval;
  v_label      text;
  v_due        date;
  v_amount     numeric(12,2);
  v_years      numeric;
  v_created    int := 0;
  v_guard      int := 0;
begin
  select * into g from public.club_goals where id = p_goal_id;
  if not found then raise exception 'Goal not found'; end if;
  if not public.is_club_admin(g.club_id) then raise exception 'Only admins can generate contributions'; end if;

  v_step := case g.frequency
              when 'weekly'  then interval '1 week'
              when 'monthly' then interval '1 month'
              else interval '1 year' end;

  -- generate through one period beyond today, but never past end_date
  v_horizon := least( coalesce(g.end_date, current_date + v_step), current_date + v_step );

  -- align first period start
  v_period := case g.frequency
                when 'weekly'  then date_trunc('week',  g.start_date)::date
                when 'monthly' then date_trunc('month', g.start_date)::date
                else            date_trunc('year',  g.start_date)::date end;

  while v_period <= v_horizon and v_guard < 600 loop
    v_guard := v_guard + 1;

    -- period label + due date per frequency
    if g.frequency = 'weekly' then
      v_label := to_char(v_period, 'IYYY-"W"IW');
      v_due   := v_period + ((coalesce(g.due_day, 7) - 1) || ' days')::interval;
    elsif g.frequency = 'monthly' then
      v_label := to_char(v_period, 'YYYY-MM');
      v_due   := make_date(
                   extract(year from v_period)::int,
                   extract(month from v_period)::int,
                   least(coalesce(g.due_day, 1),
                         extract(day from (date_trunc('month', v_period) + interval '1 month - 1 day'))::int)
                 );
    else
      v_label := to_char(v_period, 'YYYY');
      v_due   := make_date(extract(year from v_period)::int, coalesce(g.due_month, 1), coalesce(g.due_day, 1));
    end if;

    -- amount with increment ramp
    v_years  := extract(epoch from age(v_period, g.start_date)) / (365.25 * 86400);
    if g.increment_period_years > 0 then
      v_amount := g.contribution_amount + g.increment_amount * floor(v_years / g.increment_period_years);
    else
      v_amount := g.contribution_amount;
    end if;

    for v_member in
      select * from public.members
      where club_id = g.club_id and status = 'active'
    loop
      insert into public.club_contributions
        (club_id, goal_id, member_id, period_label, period_start, due_date, amount_due, status)
      values
        (g.club_id, p_goal_id, v_member.id, v_label, v_period, v_due, v_amount, 'pending')
      on conflict (goal_id, member_id, period_label) do nothing;
      if found then v_created := v_created + 1; end if;
    end loop;

    v_period := (v_period + v_step)::date;
  end loop;

  return v_created;
end;
$$;

-- ── Penalty engine ─────────────────────────────────────────────
-- Creates one penalty per overdue contribution (past due + grace,
-- not fully paid, no penalty yet) using the goal's penalty config.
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
