-- Dedicated public image bucket for Open Projects.
-- Does not alter the existing APK bucket or Cloudflare R2.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-assets', 'project-assets', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Public can view project assets" on storage.objects;
create policy "Public can view project assets" on storage.objects for select to anon, authenticated using (bucket_id='project-assets');
drop policy if exists "Admins can upload project assets" on storage.objects;
create policy "Admins can upload project assets" on storage.objects for insert to authenticated with check (bucket_id='project-assets' and public.is_admin());
drop policy if exists "Admins can delete project assets" on storage.objects;
create policy "Admins can delete project assets" on storage.objects for delete to authenticated using (bucket_id='project-assets' and public.is_admin());
