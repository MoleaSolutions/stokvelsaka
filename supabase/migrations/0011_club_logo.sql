-- ════════════════════════════════════════════════════════════════
-- Stokvelsaka — 0011 Club logo (per-club branding)
-- Adds clubs.logo_url and a PUBLIC 'club-logos' storage bucket.
-- Bucket layout:  club-logos/<club_id>/<filename>
-- Logos are public so <img src> renders without signed URLs; writes
-- are restricted to admins of the owning club via the folder = club_id.
-- ════════════════════════════════════════════════════════════════

-- Column to store the public URL of the club's logo (null = use initial).
alter table public.clubs add column if not exists logo_url text;

-- Public bucket: 2 MB cap, raster + svg.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'club-logos', 'club-logos', true, 2097152,
  array['image/png','image/jpeg','image/webp','image/svg+xml']
)
on conflict (id) do nothing;

-- Policies are dropped first so this file is safe to re-run.
drop policy if exists club_logos_read   on storage.objects;
drop policy if exists club_logos_insert on storage.objects;
drop policy if exists club_logos_update on storage.objects;
drop policy if exists club_logos_delete on storage.objects;

-- Read: anyone (bucket is public; needed so logos render on the login/landing chrome too).
create policy club_logos_read on storage.objects for select to public
using ( bucket_id = 'club-logos' );

-- Write: only an active admin of the owning club (first path segment is the club_id).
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
