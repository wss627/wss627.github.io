# LUCY PORTFOLIO® portfolio CMS setup

The CMS uses Supabase Auth, Postgres, and a **private** Supabase Storage bucket. Existing homepage work remains in `app/data.js`; the CMS adds projects without replacing those entries. No credentials are included in the website source.

## 1. Create a Supabase project

Create a Supabase account at [supabase.com](https://supabase.com/) and a project. Choose an EU region (for example, Ireland if offered) for a site and owner based in Ireland. A free project is enough to try the CMS. The current pricing page lists Free at $0 with 1 GB file storage and projects may pause after one week of inactivity; Pro starts at $25/month and includes 100 GB file storage. Storage and egress beyond plan quotas can cost extra. Check [current Supabase pricing](https://supabase.com/pricing) before choosing a production plan.

## 2. Add the connection settings locally

Copy `.env.example` to `.env.local` in the project root (next to `package.json`), then fill in values copied from Supabase **Project Settings → API**:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

The publishable/anon key is designed for frontend use with RLS. Do **not** add a `service_role` or secret key to this app. `.env.local` is ignored by Git. Restart the development server after changing it.

## 3. Create or update the database tables and private media bucket

In the Supabase project, open **SQL Editor**, paste and run the contents of `supabase/migrations/202611290001_portfolio_cms.sql`. This creates the CMS tables, public/draft access rules, and private `portfolio-media` bucket with image/video file restrictions. Keep the bucket private.

If you already installed the CMS before this portfolio update, also run `supabase/migrations/202611290003_multidisciplinary_portfolio.sql` once. It preserves existing rows while adding multi-category projects, multiple video uploads/URLs, and thumbnail aspect ratios.

To show verified view counts on Brand Collaborations cards, run `supabase/migrations/202611290004_project_view_count.sql` once in the Supabase SQL Editor. Enter each count in the project's **Views** field in `/admin`; leave it blank when the platform does not provide a confirmed count.

## 4. Create your admin login

In Supabase **Authentication → Users**, add an account using your own email and a strong password. Then copy that user's UUID and run this SQL in the SQL Editor:

```sql
insert into public.portfolio_admins (user_id)
values ('PASTE-YOUR-AUTH-USER-UUID-HERE');
```

Only a user explicitly added to `portfolio_admins` can use `/admin` or manage media/projects. Public visitors can read published projects only. No public sign-up page is provided.

## 5. Bring the four existing portfolio cases into the dashboard

To make the four current homepage case studies editable in `/admin`, open `supabase/seed-existing-projects.sql`, replace `PASTE-YOUR-AUTH-USER-UUID-HERE` with your admin user's UUID, and run it once in SQL Editor. The text is copied from the existing site data; no new clients, results, or work are added. Until you run this, the existing homepage projects remain visible as they are, but only new CMS projects appear in the dashboard.

## 6. Start using the dashboard

Restart the app and open `http://localhost:3001/admin` (or the port printed by Next.js). Sign in, create a project, choose its category, add text and media, then leave **Publish this project** unchecked to save a draft. Published entries appear on the homepage and receive a page at `/projects/your-project-slug`.

Images can be up to 15 MB each and videos up to 50 MB with the default setup. Supabase Free currently caps individual uploads at 50 MB; paid plans can allow larger files after you raise the global and bucket limits in Supabase and the app's matching upload limit. Each project can appear in several of the six portfolio filters, include multiple images, uploaded videos, and platform URLs, and use landscape, portrait (9:16), or square thumbnails. YouTube and Vimeo links can be embedded; links to other platforms are presented as watch links. Uploaded media persists in Supabase Storage after deployment; it is not saved in the deploy's temporary filesystem.

## Media safety and publishing

Media lives in a private bucket. The server generates short-lived signed URLs for published work; uploaded draft media is not listed publicly. The included RLS policies also restrict database changes and uploads to the registered admin account. Keep the Supabase publishable key as the only key in `.env.local`; never use a service role key in this website.

The source code is prepared locally, but it becomes operational only after these account-specific setup steps. Deploying the website is a separate decision and has not been done.
