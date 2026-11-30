import Link from "next/link";
import { getAdminClient } from "../../lib/supabase/server";
import { portfolioCategories } from "../data";
import { login, logout, setPublished } from "./actions";
import ProjectForm from "./project-form";
import DeleteProjectButton from "./delete-project-button";
import SubmitButton from "./submit-button";
import ThemeSwitcher from "../theme-switcher";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }) {
  const query = await searchParams;
  const setup = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const admin = await getAdminClient();

  if (!admin) {
    const error = query?.error;
    return (
      <div className="page-shell cms-shell">
        <header className="cms-header">
          <Link className="cms-brand" href="/" translate="no">
            LUCY PORTFOLIO<sup>®</sup>
          </Link>
          <span>PRIVATE PROJECT MANAGER</span>
          <ThemeSwitcher />
        </header>
        <main id="main-content">
          <section className="cms-login">
            <p className="cms-kicker">
              <span translate="no">LUCY PORTFOLIO®</span> / ADMIN
            </p>
            <h1>
              Welcome
              <br />
              <em>back.</em>
            </h1>
            {setup ? (
              <div className="cms-notice">
                <strong>Setup required</strong>
                <p>
                  Connect a Supabase project and apply the included database setup before logging in. Follow <code>SUPABASE_SETUP.md</code>.
                </p>
              </div>
            ) : (
              <>
                <p className="cms-lede">Sign in with your authorised administrator account.</p>
                {error === "login" && (
                  <p className="cms-error" role="alert">
                    Email or password was incorrect. Check your credentials and try again.
                  </p>
                )}
                {error === "unauthorised" && (
                  <p className="cms-error" role="alert">
                    This account does not have administrator access. Sign in with an authorised admin account.
                  </p>
                )}
                <form action={login} className="cms-form cms-login-form">
                  <label>
                    Email
                    <input
                      name="email"
                      type="email"
                      required
                      autoComplete="username"
                      spellCheck={false}
                      placeholder="you@example.com…"
                    />
                  </label>
                  <label>
                    Password
                    <input name="password" type="password" required autoComplete="current-password" />
                  </label>
                  <SubmitButton className="cms-primary" pendingLabel="Signing in…">
                    Sign in
                  </SubmitButton>
                </form>
              </>
            )}
          </section>
        </main>
        <footer className="cms-foot">
          © 2026 <span translate="no">LUCY PORTFOLIO®</span> — By Shao Shiuan Wang
        </footer>
      </div>
    );
  }

  const { data: projects = [] } = await admin.supabase
    .from("portfolio_projects")
    .select("*")
    .order("updated_at", { ascending: false });
  const publishedCount = projects.filter((project) => project.published).length;

  return (
    <div className="page-shell cms-shell">
      <header className="cms-header">
        <Link className="cms-brand" href="/" translate="no">
          LUCY PORTFOLIO<sup>®</sup>
        </Link>
        <span>
          PROJECT MANAGER / <span className="cms-accent">SIGNED IN</span>
        </span>
        <form action={logout}>
          <button className="cms-text-button" type="submit">
            Sign out
          </button>
        </form>
        <ThemeSwitcher />
      </header>
      <main id="main-content">
        <section className="cms-dashboard">
          <p className="cms-kicker">
            <span translate="no">LUCY PORTFOLIO®</span> / ADMIN
          </p>
          <div className="cms-title-row">
            <div>
              <h1>
                Project
                <br />
                <em>manager.</em>
              </h1>
              <p className="cms-lede">Add, organise, and publish your portfolio work.</p>
            </div>
            <div className="cms-counts">
              <div>
                <strong>{projects.length}</strong>
                <span>Total projects</span>
              </div>
              <div>
                <strong>{publishedCount}</strong>
                <span>Published</span>
              </div>
            </div>
          </div>
          <ProjectForm />
          <section className="cms-project-list">
            <div className="cms-list-heading">
              <h2>Your Projects</h2>
              <span>{projects.length} ITEMS</span>
            </div>
            {projects.length === 0 ? (
              <p className="cms-empty">No CMS projects yet. The existing homepage projects are preserved.</p>
            ) : (
              projects.map((project) => {
                const categories = project.categories?.length ? project.categories : [project.category];
                const labels = categories
                  .map((slug) => portfolioCategories.find((item) => item.slug === slug)?.label || slug)
                  .join(" / ");
                return (
                  <article className="cms-project-row" key={project.id}>
                    <div>
                      <span className="cms-kicker">
                        {labels} / {project.published ? "PUBLISHED" : "DRAFT"}
                      </span>
                      <h3>{project.title}</h3>
                      <p>/{project.slug}</p>
                    </div>
                    <div className="cms-row-actions">
                      <form action={setPublished.bind(null, project.id, !project.published)}>
                        <SubmitButton
                          className="cms-secondary"
                          pendingLabel={project.published ? "Unpublishing…" : "Publishing…"}
                        >
                          {project.published ? "Unpublish" : "Publish"}
                        </SubmitButton>
                      </form>
                      <details className="cms-edit">
                        <summary>Edit</summary>
                        <ProjectForm initial={project} />
                      </details>
                      <DeleteProjectButton projectId={project.id} projectTitle={project.title} />
                    </div>
                  </article>
                );
              })
            )}
          </section>
          <p className="cms-tip">
            Existing homepage projects stay on your website; use the setup guide to bring them into your dashboard.
          </p>
        </section>
      </main>
      <footer className="cms-foot">
        © 2026 <span translate="no">LUCY PORTFOLIO®</span> — By Shao Shiuan Wang
      </footer>
    </div>
  );
}
