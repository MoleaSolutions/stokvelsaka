-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0007 Enhancements
-- Adds: goal increment modes (percent vs fixed, simple vs compound),
--        meeting time/duration + apologies, a member self-service
--        apology RPC, and a club_documents table (constitution + more)
--        with RLS and a private storage bucket.
-- Idempotent: safe to re-run.
-- ════════════════════════════════════════════════════════════════

-- ── club_goals: increment mode + interest method ───────────────
alter table public.club_goals
  add column if not exists increment_mode  text not null default 'fixed'
    check (increment_mode in ('fixed','percent')),
  add column if not exists interest_method text not null default 'simple'
    check (interest_method in ('simple','compound'));

comment on column public.club_goals.increment_mode is
  'fixed = add increment_amount (R); percent = grow by increment_amount %';
comment on column public.club_goals.interest_method is
  'simple = linear ramp; compound = compounding each increment period';

-- Re-create the contribution engine so the increment ramp honours
-- increment_mode (fixed R vs percent) and interest_method (simple vs compound).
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
  v_steps      int;
  v_rate       numeric;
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

  v_horizon := least( coalesce(g.end_date, current_date + v_step), current_date + v_step );

  v_period := case g.frequency
                when 'weekly'  then date_trunc('week',  g.start_date)::date
                when 'monthly' then date_trunc('month', g.start_date)::date
                else            date_trunc('year',  g.start_date)::date end;

  while v_period <= v_horizon and v_guard < 600 loop
    v_guard := v_guard + 1;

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

    -- how many increment periods have elapsed
    v_years := extract(epoch from age(v_period, g.start_date)) / (365.25 * 86400);
    if g.increment_period_years > 0 then
      v_steps := floor(v_years / g.increment_period_years)::int;
    else
      v_steps := 0;
    end if;

    if v_steps <= 0 then
      v_amount := g.contribution_amount;
    elsif coalesce(g.increment_mode, 'fixed') = 'percent' then
      v_rate := coalesce(g.increment_amount, 0) / 100.0;
      if coalesce(g.interest_method, 'simple') = 'compound' then
        v_amount := g.contribution_amount * power(1 + v_rate, v_steps);
      else
        v_amount := g.contribution_amount * (1 + v_rate * v_steps);
      end if;
    else
      -- fixed Rand increment (linear/additive)
      v_amount := g.contribution_amount + coalesce(g.increment_amount, 0) * v_steps;
    end if;
    v_amount := round(v_amount, 2);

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

-- ── club_operations: meeting time, duration and apologies ──────
alter table public.club_operations
  add column if not exists meeting_time     time,
  add column if not exists duration_minutes int  not null default 60,
  add column if not exists apologies        jsonb not null default '[]'::jsonb; -- member_ids who sent apologies

-- Let a member add/remove their own apology for a meeting (SECURITY DEFINER
-- so members don't need broad write access to club_operations).
create or replace function public.toggle_apology(p_operation_id uuid)
returns public.club_operations
language plpgsql security definer set search_path = public as $$
declare
  v_op     public.club_operations;
  v_member uuid;
  v_list   jsonb;
begin
  select * into v_op from public.club_operations where id = p_operation_id;
  if not found then raise exception 'Meeting not found'; end if;

  v_member := public.current_member_id(v_op.club_id);
  if v_member is null then raise exception 'Not a member of this club'; end if;

  if v_op.apologies ? v_member::text then
    -- remove
    select coalesce(jsonb_agg(e), '[]'::jsonb) into v_list
    from jsonb_array_elements_text(v_op.apologies) e
    where e <> v_member::text;
  else
    -- add
    v_list := v_op.apologies || to_jsonb(v_member::text);
  end if;

  update public.club_operations set apologies = v_list where id = p_operation_id
  returning * into v_op;
  return v_op;
end;
$$;
grant execute on function public.toggle_apology(uuid) to authenticated;

-- ── club_documents (constitution + additional club documents) ──
create table if not exists public.club_documents (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs(id) on delete cascade,
  title       text not null,
  doc_type    text not null default 'other'
              check (doc_type in ('constitution','minutes','policy','financials','other')),
  description text,
  file_url    text,        -- external link, OR
  storage_path text,       -- path in the 'club-docs' bucket
  uploaded_by uuid references public.members(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_documents_club on public.club_documents(club_id);
create or replace trigger trg_documents_updated before update on public.club_documents
  for each row execute function public.set_updated_at();

alter table public.club_documents enable row level security;
-- Members read; admins write (mirrors the rest of the app).
drop policy if exists docs_read  on public.club_documents;
drop policy if exists docs_write on public.club_documents;
create policy docs_read  on public.club_documents for select to authenticated
  using (public.is_club_member(club_id));
create policy docs_write on public.club_documents for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));

-- Optional: migrate any existing free-text constitution on the club into a
-- document row so members can see it under Documents.
insert into public.club_documents (club_id, title, doc_type, description)
select c.id, 'Constitution', 'constitution', c.constitution
from public.clubs c
where coalesce(btrim(c.constitution), '') <> ''
  and not exists (
    select 1 from public.club_documents d
    where d.club_id = c.id and d.doc_type = 'constitution'
  );

-- ── Storage bucket for uploaded documents (private) ────────────
insert into storage.buckets (id, name, public)
values ('club-docs', 'club-docs', false)
on conflict (id) do nothing;

-- Path convention: club-docs/<club_id>/<file>. Members read, admins write.
drop policy if exists docs_bucket_read  on storage.objects;
drop policy if exists docs_bucket_write on storage.objects;
create policy docs_bucket_read on storage.objects for select to authenticated
  using (
    bucket_id = 'club-docs'
    and public.is_club_member( (split_part(name, '/', 1))::uuid )
  );
create policy docs_bucket_write on storage.objects for all to authenticated
  using (
    bucket_id = 'club-docs'
    and public.is_club_admin( (split_part(name, '/', 1))::uuid )
  )
  with check (
    bucket_id = 'club-docs'
    and public.is_club_admin( (split_part(name, '/', 1))::uuid )
  );
