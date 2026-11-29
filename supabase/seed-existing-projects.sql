-- Run once after adding your admin user to public.portfolio_admins.
-- Replace the UUID below with that same Supabase Auth user ID.
with admin_user as (
  select 'PASTE-YOUR-AUTH-USER-UUID-HERE'::uuid as user_id
)
insert into public.portfolio_projects (
  title, slug, client, category, project_date, description,
  video_orientation, tools, published, created_by
)
select seed.title, seed.slug, seed.client, seed.category, seed.project_date,
       seed.description, 'horizontal', '{}'::text[], true, admin_user.user_id
from admin_user
cross join (values
  ('Retail product and campaign design', 'retail-product-and-campaign-design', 'California Umbrella', 'graphic-design', 'Sep 2020 - Present', 'Designed and edited packaging, product listings, and promotional materials for online retail and print. Reviewed more than 1,000 branded assets before release.'),
  ('Investor website redesign', 'investor-website-redesign', 'Capital Futures', 'digital-marketing', 'Sep 2017 - Mar 2019', 'Led UX design and content layout for a full website redesign, and created finance visuals and video for investor-facing communications.'),
  ('Travel campaign content', 'travel-campaign-content', 'North Star Adventures', 'social-media', 'Sep - Oct 2019', 'Created content for more than 10 tour campaigns, alongside brochures, flyers, print collateral, and custom landing pages.'),
  ('Editorial layout and visual production', 'editorial-layout-and-visual-production', 'DIGITIMES Asia', 'graphic-design', 'Jan 2015 - Jun 2016', 'Supported the design team with page layout and visual production for a technology industry media outlet.')
) as seed(title, slug, client, category, project_date, description)
on conflict (slug) do nothing;
