-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0009 Event apologies (RSVP "can't attend")
-- Members can send apologies for an upcoming event, the same way they can
-- for meetings. Stored as an array of member_ids on the event.
-- Idempotent: safe to re-run.
-- ════════════════════════════════════════════════════════════════

alter table public.club_events
  add column if not exists apologies jsonb not null default '[]'::jsonb;

-- Member self-service: add/remove the current member from an event's apologies.
create or replace function public.toggle_event_apology(p_event_id uuid)
returns public.club_events
language plpgsql security definer set search_path = public as $$
declare
  v_event  public.club_events;
  v_member uuid;
  v_list   jsonb;
begin
  select * into v_event from public.club_events where id = p_event_id;
  if not found then raise exception 'Event not found'; end if;

  v_member := public.current_member_id(v_event.club_id);
  if v_member is null then raise exception 'Not a member of this club'; end if;

  if v_event.apologies ? v_member::text then
    select coalesce(jsonb_agg(e), '[]'::jsonb) into v_list
    from jsonb_array_elements_text(v_event.apologies) e
    where e <> v_member::text;
  else
    v_list := v_event.apologies || to_jsonb(v_member::text);
  end if;

  update public.club_events set apologies = v_list where id = p_event_id
  returning * into v_event;
  return v_event;
end;
$$;
grant execute on function public.toggle_event_apology(uuid) to authenticated;
