-- Optional verified views metric shown on Brand Collaborations cards.
alter table public.portfolio_projects
  add column if not exists view_count bigint check (view_count is null or view_count >= 0);
