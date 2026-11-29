-- Run this once in Supabase SQL Editor for the project database.
create extension if not exists pgcrypto;

create table if not exists public.portfolio_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  client text,
  category text not null check (category in ('graphic-design','branding','brand-collaborations','youtube','social-media','digital-marketing')),
  categories text[] not null default '{}',
  cover_path text,
  gallery_paths text[] not null default '{}',
  video_path text,
  video_url text,
  video_paths text[] not null default '{}',
  video_urls text[] not null default '{}',
  video_orientation text not null default 'horizontal' check (video_orientation in ('horizontal','vertical')),
  media_ratio text not null default 'landscape' check (media_ratio in ('landscape','portrait','square')),
  description text not null,
  role text,
  result text,
  tools text[] not null default '{}',
  project_date text,
  published boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_video_url_valid check (video_url is null or video_url ~* '^https://')
);

alter table public.portfolio_admins enable row level security;
alter table public.portfolio_projects enable row level security;

grant select on public.portfolio_admins to authenticated;
grant select on public.portfolio_projects to anon, authenticated;
grant insert, update, delete on public.portfolio_projects to authenticated;

drop policy if exists "Admins can read own admin record" on public.portfolio_admins;
create policy "Admins can read own admin record" on public.portfolio_admins
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Published projects are public" on public.portfolio_projects;
create policy "Published projects are public" on public.portfolio_projects
  for select to anon, authenticated using (published or exists (
    select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())
  ));

drop policy if exists "Admins can insert projects" on public.portfolio_projects;
create policy "Admins can insert projects" on public.portfolio_projects
  for insert to authenticated with check (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())) and created_by = (select auth.uid()));

drop policy if exists "Admins can update projects" on public.portfolio_projects;
create policy "Admins can update projects" on public.portfolio_projects
  for update to authenticated using (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));

drop policy if exists "Admins can delete projects" on public.portfolio_projects;
create policy "Admins can delete projects" on public.portfolio_projects
  for delete to authenticated using (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media', 'portfolio-media', false, 52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/quicktime','video/webm','video/x-m4v'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins manage portfolio media" on storage.objects;
create policy "Admins manage portfolio media" on storage.objects
  for all to authenticated using (
    bucket_id = 'portfolio-media' and exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid()))
  ) with check (
    bucket_id = 'portfolio-media' and exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid()))
  );

drop policy if exists "Published project media can be signed" on storage.objects;
create policy "Published project media can be signed" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'portfolio-media' and exists (
      select 1 from public.portfolio_projects p where p.published and (
        p.cover_path = storage.objects.name or p.video_path = storage.objects.name or p.video_paths @> array[storage.objects.name] or p.gallery_paths @> array[storage.objects.name]
      )
    )
  );
