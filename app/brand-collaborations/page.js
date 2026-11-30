import Link from "next/link";
import { getPublishedProjects } from "../../lib/projects";
import { resolveBrandCollabViewCounts } from "../../lib/youtube";
import ViewCounter from "./view-counter";
import ThemeSwitcher from "../theme-switcher";
import { featuredBrandCollaborations } from "../data";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Brand Collaborations | LUCY PORTFOLIO® — Lucy Wang",
  description: "Selected brand collaboration projects by Shao Shiuan (Lucy) Wang.",
};

function isInstagramUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname.endsWith("instagram.com") && /^\/(reel|p|tv)\/[^/]+/.test(parsed.pathname);
  } catch {
    return false;
  }
}

function isYouTubeUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname === "youtu.be" || parsed.hostname.endsWith("youtube.com");
  } catch {
    return false;
  }
}

export default async function BrandCollaborationsPage() {
  const [publishedProjects, collabViewCounts] = await Promise.all([
    getPublishedProjects(),
    resolveBrandCollabViewCounts(featuredBrandCollaborations),
  ]);
  const projects = publishedProjects.filter((project) => project.categories?.includes("brand-collaborations"));
  const cmsItems = projects.map((project) => {
    const reelUrl = (project.video_urls || []).find(isInstagramUrl);
    return {
      key: project.id,
      title: project.title,
      brand: project.client || "BRAND COLLABORATION",
      href: reelUrl || `/projects/${project.slug}`,
      external: Boolean(reelUrl),
      cover_url: project.cover_url,
      view_count: project.view_count,
    };
  });
  const cmsReelUrls = new Set(cmsItems.filter((item) => item.external).map((item) => item.href));
  const wallItems = [
    ...cmsItems,
    ...featuredBrandCollaborations
      .filter((reel) => !cmsReelUrls.has(reel.url))
      .map((reel) => ({
        ...reel,
        key: reel.url,
        href: reel.url,
        external: true,
        view_count: collabViewCounts[reel.url] ?? reel.view_count ?? null,
      })),
  ];
  const emptySlots = Array.from({ length: Math.max(0, 6 - wallItems.length) }, (_, index) => index);

  return <main className="collab-page">
    <header className="cms-header"><Link className="cms-brand" href="/">LUCY PORTFOLIO<sup>®</sup></Link><nav className="youtube-nav"><Link href="/#work">Selected work</Link><Link href="/youtube">Video &amp; YouTube</Link><Link href="/#about">About</Link><ThemeSwitcher /></nav></header>
    <section className="collab-hero">
      <p className="eyebrow">Selected work / Brand collaborations</p>
      <h1>Made<br /><em>together.</em></h1>
      <p className="collab-intro">Creative collaborations can bring visual identity, campaign design, social content and video together in one project.</p>
      <div className="collab-hero-meta"><span>{String(projects.length).padStart(2, "0")} PUBLISHED PROJECTS</span><span>BRAND COLLABORATIONS / MULTIDISCIPLINARY WORK</span></div>
    </section>

    <section className="collab-featured" aria-label="Brand collaboration cover gallery">
      <div className="collab-featured-heading"><p className="cms-kicker">FEATURED COLLABORATIONS / INSTAGRAM REELS</p><h2>Reels<br /><em>in motion.</em></h2></div>
      <div className="collab-wall">{wallItems.map((item, index) => {
        const isYouTube = isYouTubeUrl(item.href);
        return <article className="collab-wall-item" key={item.key}>
          <a className="collab-wall-card" href={item.href} target={item.external ? "_blank" : undefined} rel={item.external ? "noreferrer" : undefined} aria-label={`${item.title}${item.external ? (isYouTube ? " — Watch video on YouTube" : " — Open Reel on Instagram") : " — View project"}`}>
            <div className="collab-wall-media">
              {item.cover_url ? <img style={item.cover_position ? { objectPosition: item.cover_position } : undefined} src={item.cover_url} alt={`${item.title} cover`} loading="lazy" /> : <div className="collab-wall-placeholder"><span>REEL / {item.brand}</span><strong>{item.title}</strong></div>}
              <span className="collab-wall-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="collab-wall-play" aria-hidden="true">↗</span>
              <div className="collab-wall-overlay"><span className="collab-wall-brand">{item.brand}</span><div><ViewCounter count={item.view_count} /><small>VIEWS</small></div></div>
            </div>
            <div className="collab-wall-caption"><h3>{item.title}</h3><span>{item.external ? (isYouTube ? "WATCH VIDEO ↗" : "OPEN REEL ↗") : "VIEW PROJECT ↗"}</span></div>
          </a>
        </article>;
      })}{emptySlots.map((slot) => <article className="collab-wall-item collab-wall-empty" key={`empty-${slot}`} aria-label="Reserved space for a future collaboration Reel">
        <div className="collab-wall-card collab-wall-empty-card"><div className="collab-wall-media collab-wall-empty-media"><span className="collab-wall-empty-plus" aria-hidden="true">+</span><div className="collab-wall-overlay"><span className="collab-wall-brand">NEXT REEL</span><span className="collab-wall-empty-label">COMING SOON</span></div></div></div>
      </article>)}</div>
    </section>

    <footer className="youtube-footer"><Link className="text-link" href="/#work">← Back to all selected work</Link><p>© 2026 LUCY PORTFOLIO® — By Shao Shiuan Wang</p></footer>
  </main>;
}
