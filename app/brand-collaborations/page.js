import Link from "next/link";
import { portfolioCategories } from "../data";
import { getPublishedProjects } from "../../lib/projects";
import ViewCounter from "./view-counter";
import ThemeSwitcher from "../theme-switcher";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Brand Collaborations | LUCY STUDIO® — Lucy Wang",
  description: "Selected brand collaboration projects by Shao Shiuan (Lucy) Wang.",
};

function instagramEmbedUrl(url) {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith("instagram.com")) return null;
    const match = parsed.pathname.match(/^\/(reel|p|tv)\/([^/]+)/);
    return match ? `https://www.instagram.com/${match[1]}/${match[2]}/embed` : null;
  } catch {
    return null;
  }
}

const featuredReels = [
  { title: "Featured collaboration Reel", brand: "INSTAGRAM REEL", url: "https://www.instagram.com/reel/DaNm0hyqc6s/" },
  { title: "EPOP English App", brand: "EPOP / INSTAGRAM REEL", url: "https://www.instagram.com/reel/DfZBSJNBm-D/" },
];

export default async function BrandCollaborationsPage() {
  const projects = (await getPublishedProjects()).filter((project) => project.categories?.includes("brand-collaborations"));
  const cmsReels = projects.flatMap((project) => {
    const url = (project.video_urls || []).find((item) => instagramEmbedUrl(item));
    return project.cover_url && url ? [{ title: project.title, brand: project.client || "BRAND COLLABORATION", url, cover_url: project.cover_url, view_count: project.view_count, projectId: project.id }] : [];
  });
  const featuredUrls = new Set(cmsReels.map((reel) => reel.url));
  const reels = [...cmsReels, ...featuredReels.filter((reel) => !featuredUrls.has(reel.url))];
  const featuredProjectIds = new Set(cmsReels.map((reel) => reel.projectId));
  const remainingProjects = projects.filter((project) => !featuredProjectIds.has(project.id));

  return <main className="collab-page">
    <header className="cms-header"><Link className="cms-brand" href="/">LUCY STUDIO<sup>®</sup></Link><nav className="youtube-nav"><Link href="/#work">Selected work</Link><Link href="/youtube">Video &amp; YouTube</Link><Link href="/#about">About</Link><ThemeSwitcher /></nav></header>
    <section className="collab-hero">
      <p className="eyebrow">Selected work / Brand collaborations</p>
      <h1>Made<br /><em>together.</em></h1>
      <p className="collab-intro">Creative collaborations can bring visual identity, campaign design, social content and video together in one project.</p>
      <div className="collab-hero-meta"><span>{String(projects.length).padStart(2, "0")} PUBLISHED PROJECTS</span><span>BRAND COLLABORATIONS / MULTIDISCIPLINARY WORK</span></div>
    </section>

    <section className="collab-featured" aria-label="Featured Instagram collaboration Reels">
      <div className="collab-featured-heading"><p className="cms-kicker">FEATURED COLLABORATIONS / INSTAGRAM REELS</p><h2>Reels<br /><em>in motion.</em></h2></div>
      <div className="collab-featured-list">{reels.map((reel) => <article className="collab-featured-card" key={reel.url}>
        <div className="collab-reel-frame">
          {reel.cover_url ? <a className="collab-reel-cover-link" href={reel.url} target="_blank" rel="noreferrer" aria-label={`Play ${reel.title} on Instagram`}><img src={reel.cover_url} alt={`${reel.title} Reel cover`} loading="lazy" /><span className="collab-reel-play" aria-hidden="true">▶</span></a> : <iframe src={instagramEmbedUrl(reel.url)} title={reel.title} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen />}
          <div className="collab-reel-overlay"><span className="collab-reel-brand">{reel.brand}</span><div><ViewCounter count={reel.view_count} /><small>VIEWS</small></div></div>
        </div>
        <h3>{reel.title}</h3>
        <a className="collab-featured-open" href={reel.url} target="_blank" rel="noreferrer">Open Reel on Instagram ↗</a>
      </article>)}</div>
    </section>

    {remainingProjects.length ? <section className="collab-project-grid" aria-label="Published brand collaboration projects">
      {remainingProjects.map((project, index) => {
        const categories = (project.categories || []).map((slug) => portfolioCategories.find((category) => category.slug === slug)?.label || slug);
        const instagramUrl = (project.video_urls || []).find((url) => instagramEmbedUrl(url));
        const embedUrl = instagramUrl ? instagramEmbedUrl(instagramUrl) : null;
        const uploadedVideo = project.video_file_urls?.[0];
        return <article className="collab-project" key={project.id}>
          <div className="collab-project-media">
            {embedUrl ? <iframe src={embedUrl} title={`${project.title} Instagram Reel`} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen /> : uploadedVideo && project.video_orientation === "vertical" ? <video controls playsInline preload="metadata" poster={project.cover_url || undefined}><source src={uploadedVideo.url} /></video> : project.cover_url ? <img src={project.cover_url} alt={`${project.title} cover`} loading="lazy" /> : <span className="collab-cover-placeholder"><i>{project.client || "BRAND COLLABORATION"}</i><strong>{project.title}</strong><b>{String(index + 1).padStart(2, "0")}</b></span>}
            <span className="collab-index">{String(index + 1).padStart(2, "0")}</span>
            <Link className="collab-open" href={`/projects/${project.slug}`}>Project details ↗</Link>
          </div>
          <div className="collab-project-info">
            <p className="cms-kicker">{[project.client, project.project_date].filter(Boolean).join(" / ") || "BRAND COLLABORATION"}</p>
            <h2>{project.title}</h2>
            <div className="collab-views"><strong>{project.view_count == null ? "—" : Number(project.view_count).toLocaleString("en-IE")}</strong><span>VIEWS</span></div>
            <div className="collab-card-bottom"><div className="collab-tags">{categories.map((category) => <span key={category}>{category}</span>)}</div><Link className="collab-details-link" href={`/projects/${project.slug}`}>Open ↗</Link></div>
          </div>
        </article>;
      })}
    </section> : <section className="collab-empty">
      <p className="cms-kicker">BRAND COLLABORATIONS / 00</p>
      <h2>Room for<br /><em>what’s next.</em></h2>
      <p>Published projects assigned to “Brand Collaborations” will appear here. A project can include its campaign artwork, social assets and video together on its detail page.</p>
      <Link className="text-link" href="/#work">Back to selected work ↗</Link>
    </section>}

    <footer className="youtube-footer"><Link className="text-link" href="/#work">← Back to all selected work</Link><p>© 2026 LUCY STUDIO® — By Shao Shiuan Wang</p></footer>
  </main>;
}
