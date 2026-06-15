-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0010 Apology timestamps
-- Records WHEN an apology was sent (per member) for meetings and events.
-- apology_times is a { "<member_id>": "<iso timestamp>" } map kept in sync
-- by the toggle RPCs.
-- Idempotent: safe to re-run.
-- ════════════════════════════════════════════════════════════════

alter table public.club_operations
  add column if not exists apology_times jsonb not null default '{}'::jsonb;
alter table public.club_events
  add column if not exists apology_times jsonb not null default '{}'::jsonb;

-- ── Meetings: toggle apology + maintain timestamp ──────────────
create or replace function public.toggle_apology(p_operation_id uuid)
returns public.club_operations
language plpgsql security definer set search_path = public as $$
declare
  v_op     public.club_operations;
  v_member uuid;
  v_list   jsonb;
  v_times  jsonb;
begin
  select * into v_op from public.club_operations where id = p_operation_id;
  if not found then raise exception 'Meeting not found'; end if;

  v_member := public.current_member_id(v_op.club_id);
  if v_member is null then raise exception 'Not a member of this club'; end if;

  if v_op.apologies ? v_member::text then
    select coalesce(jsonb_agg(e), '[]'::jsonb) into v_list
    from jsonb_array_elements_text(v_op.apologies) e
    where e <> v_member::text;
    v_times := coalesce(v_op.apology_times, '{}'::jsonb) - v_member::text;
  else
    v_list  := v_op.apologies || to_jsonb(v_member::text);
    v_times := coalesce(v_op.apology_times, '{}'::jsonb)
               || jsonb_build_object(v_member::text, to_jsonb(now()));
  end if;

  update public.club_operations
    set apologies = v_list, apology_times = v_times
    where id = p_operation_id
  returning * into v_op;
  return v_op;
end;
$$;
grant execute on function public.toggle_apology(uuid) to authenticated;

-- ── Events: toggle apology + maintain timestamp ────────────────
create or replace function public.toggle_event_apology(p_event_id uuid)
returns public.club_events
language plpgsql security definer set search_path = public as $$
declare
  v_event  public.club_events;
  v_member uuid;
  v_list   jsonb;
  v_times  jsonb;
begin
  select * into v_event from public.club_events where id = p_event_id;
  if not found then raise exception 'Event not found'; end if;

  v_member := public.current_member_id(v_event.club_id);
  if v_member is null then raise exception 'Not a member of this club'; end if;

  if v_event.apologies ? v_member::text then
    select coalesce(jsonb_agg(e), '[]'::jsonb) into v_list
    from jsonb_array_elements_text(v_event.apologies) e
    where e <> v_member::text;
    v_times := coalesce(v_event.apology_times, '{}'::jsonb) - v_member::text;
  else
    v_list  := v_event.apologies || to_jsonb(v_member::text);
    v_times := coalesce(v_event.apology_times, '{}'::jsonb)
               || jsonb_build_object(v_member::text, to_jsonb(now()));
  end if;

  update public.club_events
    set apologies = v_list, apology_times = v_times
    where id = p_event_id
  returning * into v_event;
  return v_event;
end;
$$;
grant execute on function public.toggle_event_apology(uuid) to authenticated;
