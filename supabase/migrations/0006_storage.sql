-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0006 Storage (Proof of Payment uploads)
-- Bucket layout:  pops/<club_id>/<contribution_id>/<filename>
-- Private bucket; access scoped to club membership via RLS helpers.
-- Retention: 1.5 years (see delete_expired_pops + scheduling note).
-- ════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pops', 'pops', false, 10485760,
  array['image/png','image/jpeg','image/webp','application/pdf']
)
on conflict (id) do nothing;

-- Policies are dropped first so this file is safe to re-run.
drop policy if exists pops_read   on storage.objects;
drop policy if exists pops_insert on storage.objects;
drop policy if exists pops_update on storage.objects;
drop policy if exists pops_delete on storage.objects;

-- Read: any active member of the owning club
create policy pops_read on storage.objects for select to authenticated
using (
  bucket_id = 'pops'
  and public.is_club_member( ((storage.foldername(name))[1])::uuid )
);

-- Upload: any active member of the owning club (members upload their own POP)
create policy pops_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'pops'
  and public.is_club_member( ((storage.foldername(name))[1])::uuid )
);

-- Update / delete: club admins, or the original uploader
create policy pops_update on storage.objects for update to authenticated
using (
  bucket_id = 'pops'
  and (public.is_club_admin( ((storage.foldername(name))[1])::uuid ) or owner = auth.uid())
);
create policy pops_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'pops'
  and (public.is_club_admin( ((storage.foldername(name))[1])::uuid ) or owner = auth.uid())
);

-- ── Retention: purge proofs older than 18 months (1.5 years) ───
create or replace function public.delete_expired_pops()
returns integer language plpgsql security definer set search_path = storage, public as $$
declare v_count int;
begin
  with del as (
    delete from storage.objects
    where bucket_id = 'pops'
      and created_at < now() - interval '18 months'
    returning 1
  )
  select count(*) into v_count from del;
  return v_count;
end;
$$;

-- Schedule daily once pg_cron is enabled (Database → Extensions):
--   select cron.schedule('purge-pops', '0 3 * * *', $$select public.delete_expired_pops();$$);
