-- Nasser Apps: additive schema for the Open Projects section.
-- Safe to run more than once. Does not modify apps, app_versions, APK storage, or R2.
create table if not exists public.web_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_en text,
  slug text not null unique,
  short_description text,
  short_description_en text,
  description text,
  category text not null default 'مواقع إلكترونية',
  logo_url text,
  cover_url text,
  website_url text,
  github_url text,
  technologies text[] not null default '{}',
  license text not null default 'غير محدد',
  license_url text,
  install_guide text,
  featured boolean not null default false,
  sort_order integer not null default 0,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists web_projects_public_order_idx on public.web_projects (featured desc, sort_order asc, created_at desc) where status='published';
create index if not exists web_projects_category_idx on public.web_projects (category, sort_order asc) where status='published';
alter table public.web_projects enable row level security;
drop policy if exists "Public can view published web projects" on public.web_projects;
create policy "Public can view published web projects" on public.web_projects for select to anon, authenticated using (status='published' or public.is_admin());
drop policy if exists "Admins manage web projects" on public.web_projects;
create policy "Admins manage web projects" on public.web_projects for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.web_projects to anon, authenticated;
grant insert, update, delete on public.web_projects to authenticated;
