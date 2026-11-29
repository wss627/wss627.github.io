-- Upgrade an existing CMS database to multiple project categories and video links.
alter table public.portfolio_projects
  add column if not exists categories text[] not null default '{}',
  add column if not exists video_paths text[] not null default '{}',
  add column if not exists video_urls text[] not null default '{}',
  add column if not exists media_ratio text not null default 'landscape';

update public.portfolio_projects
set categories = array[category]
where coalesce(cardinality(categories), 0) = 0;

update public.portfolio_projects
set video_paths = array[video_path]
where video_path is not null and coalesce(cardinality(video_paths), 0) = 0;

update public.portfolio_projects
set video_urls = array[video_url]
where video_url is not null and coalesce(cardinality(video_urls), 0) = 0;

alter table public.portfolio_projects
  drop constraint if exists portfolio_projects_media_ratio_check;
alter table public.portfolio_projects
  add constraint portfolio_projects_media_ratio_check
  check (media_ratio in ('landscape','portrait','square'));

alter table public.portfolio_projects
  drop constraint if exists project_video_url_valid;
alter table public.portfolio_projects
  add constraint project_video_url_valid check (video_url is null or video_url ~* '^https://');

drop policy if exists "Published project media can be signed" on storage.objects;
create policy "Published project media can be signed" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'portfolio-media' and exists (
      select 1 from public.portfolio_projects p where p.published and (
        p.cover_path = storage.objects.name or p.video_path = storage.objects.name or
        p.video_paths @> array[storage.objects.name] or p.gallery_paths @> array[storage.objects.name]
      )
    )
  );
