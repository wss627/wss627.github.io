import Link from "next/link";
import { createClient, getAdminClient } from "../../lib/supabase/server";
import { portfolioCategories } from "../data";
import { deleteProject, login, logout, setPublished } from "./actions";
import ProjectForm from "./project-form";
import ThemeSwitcher from "../theme-switcher";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }) {
  const query = await searchParams;
  const setup = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const admin = await getAdminClient();

  if (!admin) {
    const error = query?.error;
    return <main className="cms-shell">
      <header className="cms-header"><Link className="cms-brand" href="/">LUCY PORTFOLIO<sup>®</sup></Link><span>PRIVATE PROJECT MANAGER</span><ThemeSwitcher /></header>
      <section className="cms-login"><p className="cms-kicker">LUCY PORTFOLIO® / ADMIN</p><h1>Welcome<br /><em>back.</em></h1>
        {setup ? <div className="cms-notice"><strong>Setup required</strong><p>Connect a Supabase project and apply the included database setup before logging in. Follow <code>SUPABASE_SETUP.md</code>.</p></div> : <>
          <p className="cms-lede">Sign in with your authorised administrator account.</p>
          {error === "login" && <p className="cms-error">Email or password was incorrect.</p>}
          {error === "unauthorised" && <p className="cms-error">This account does not have administrator access.</p>}
          <form action={login} className="cms-form cms-login-form"><label>Email<input name="email" type="email" required autoComplete="username" /></label><label>Password<input name="password" type="password" required autoComplete="current-password" /></label><button className="cms-primary" type="submit">Sign in ↗</button></form>
        </>}
      </section>
      <footer className="cms-foot">© 2026 LUCY PORTFOLIO® — By Shao Shiuan Wang</footer>
    </main>;
  }

  const { data: projects = [] } = await admin.supabase.from("portfolio_projects").select("*").order("updated_at", { ascending: false });
  const publishedCount = projects.filter((project) => project.published).length;
  return <main className="cms-shell">
    <header className="cms-header"><Link className="cms-brand" href="/">LUCY PORTFOLIO<sup>®</sup></Link><span>PROJECT MANAGER / <span className="cms-accent">SIGNED IN</span></span><form action={logout}><button className="cms-text-button">Sign out ↗</button></form><ThemeSwitcher /></header>
    <section className="cms-dashboard">
      <p className="cms-kicker">LUCY PORTFOLIO® / ADMIN</p>
      <div className="cms-title-row"><div><h1>Project<br /><em>manager.</em></h1><p className="cms-lede">Add, organise, and publish your portfolio work.</p></div><div className="cms-counts"><div><strong>{projects.length}</strong><span>Total projects</span></div><div><strong>{publishedCount}</strong><span>Published</span></div></div></div>
      <ProjectForm />
      <section className="cms-project-list"><div className="cms-list-heading"><h2>Your projects</h2><span>{projects.length} ITEMS</span></div>
        {projects.length === 0 ? <p className="cms-empty">No CMS projects yet. The existing homepage projects are preserved.</p> : projects.map((project) => {
          const categories = project.categories?.length ? project.categories : [project.category];
          const labels = categories.map((slug) => portfolioCategories.find((item) => item.slug === slug)?.label || slug).join(" / ");
          return <article className="cms-project-row" key={project.id}>
            <div><span className="cms-kicker">{labels} / {project.published ? "PUBLISHED" : "DRAFT"}</span><h3>{project.title}</h3><p>/{project.slug}</p></div>
            <div className="cms-row-actions"><form action={setPublished.bind(null, project.id, !project.published)}><button className="cms-secondary">{project.published ? "Unpublish" : "Publish"}</button></form><details className="cms-edit"><summary>Edit</summary><ProjectForm initial={project} /></details><form action={deleteProject.bind(null, project.id)}><button className="cms-danger">Delete</button></form></div>
          </article>;
        })}
      </section>
      <p className="cms-tip">Existing homepage projects stay on your website; use the setup guide to bring them into your dashboard.</p>
    </section>
    <footer className="cms-foot">© 2026 LUCY PORTFOLIO® — By Shao Shiuan Wang</footer>
  </main>;
}
