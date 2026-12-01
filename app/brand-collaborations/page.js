import Link from "next/link";
import { getPublishedProjects } from "../../lib/projects";
import { resolveBrandCollabViewCounts } from "../../lib/youtube";
import ViewCounter from "./view-counter";
import ThemeSwitcher from "../theme-switcher";
import IdleSweepGrid from "../idle-sweep-grid";
import { featuredBrandCollaborations, getImageDimensions } from "../data";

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
      .map((reel, index) => ({
        ...reel,
        key: reel.slug || `${reel.url}-${index}`,
        href: reel.url,
        external: true,
        view_count: collabViewCounts[reel.url] ?? reel.view_count ?? null,
      })),
  ];
  const nextCollabNumber = String(wallItems.length + 1).padStart(2, "0");

  return (
    <div className="page-shell collab-page">
      <header className="cms-header">
        <Link className="cms-brand" href="/" translate="no">
          LUCY PORTFOLIO<sup>®</sup>
        </Link>
        <nav className="youtube-nav" aria-label="Main navigation">
          <Link href="/#work">Selected work</Link>
          <Link href="/youtube">Video &amp; YouTube</Link>
          <Link href="/#about">About</Link>
          <ThemeSwitcher />
        </nav>
      </header>
      <main id="main-content">
        <section className="collab-featured" aria-label="Brand collaboration cover gallery">
          <div className="collab-featured-heading">
            <p className="eyebrow collab-page-eyebrow">Selected work / Brand collaborations</p>
            <p className="cms-kicker">FEATURED COLLABORATIONS / INSTAGRAM REELS</p>
            <h2>
              <span className="collab-featured-accent">Reels</span>
              <br />
              <em>in motion.</em>
            </h2>
          </div>
          <IdleSweepGrid className="collab-wall" itemSelector=".collab-wall-item:not(.collab-wall-empty)" showPauseToggle>
            {wallItems.map((item, index) => {
              const isYouTube = isYouTubeUrl(item.href);
              const dims = item.cover_url ? getImageDimensions(item.cover_url, { width: 1000, height: 1000 }) : null;
              const cardInner = (
                <>
                  <div className="collab-wall-media">
                    {item.cover_url ? (
                      <img
                        style={item.cover_position ? { objectPosition: item.cover_position } : undefined}
                        src={item.cover_url}
                        alt={`${item.title} cover`}
                        width={dims.width}
                        height={dims.height}
                        loading={index < 4 ? "eager" : "lazy"}
                        fetchPriority={index === 0 ? "high" : undefined}
                      />
                    ) : (
                      <div className="collab-wall-placeholder">
                        <span>REEL / {item.brand}</span>
                        <strong>{item.title}</strong>
                      </div>
                    )}
                    <span className="collab-wall-index">{String(index + 1).padStart(2, "0")}</span>
                    <span className="collab-wall-play" aria-hidden="true">
                      {item.external ? "↗" : "→"}
                    </span>
                    <div className="collab-wall-overlay">
                      <span className="collab-wall-brand">{item.brand}</span>
                      <div>
                        <ViewCounter count={item.view_count} />
                        <small>VIEWS</small>
                      </div>
                    </div>
                  </div>
                  <div className="collab-wall-caption">
                    <h3>{item.title}</h3>
                    <span>
                      {item.external ? (
                        <>
                          {isYouTube ? "WATCH VIDEO " : "OPEN REEL "}
                          <span aria-hidden="true">↗</span>
                        </>
                      ) : (
                        <>
                          VIEW PROJECT <span aria-hidden="true">→</span>
                        </>
                      )}
                    </span>
                  </div>
                </>
              );

              const label = `${item.title}${
                item.external ? (isYouTube ? " — Watch video on YouTube" : " — Open Reel on Instagram") : " — View project"
              }`;

              return (
                <article className="collab-wall-item" key={item.key}>
                  {item.external ? (
                    <a className="collab-wall-card" href={item.href} target="_blank" rel="noreferrer" aria-label={label}>
                      {cardInner}
                    </a>
                  ) : (
                    <Link className="collab-wall-card" href={item.href} aria-label={label}>
                      {cardInner}
                    </Link>
                  )}
                </article>
              );
            })}
            <article
              className="collab-wall-item collab-wall-empty"
              aria-label="Open for future brand collaborations"
            >
              <Link
                className="collab-wall-card collab-wall-empty-card"
                href="/#contact"
                aria-label="Your brand could be next — Get in touch to collaborate"
              >
                <div className="collab-wall-media collab-wall-empty-media">
                  <span className="collab-wall-index">{nextCollabNumber}</span>
                  <span className="collab-wall-empty-plus" aria-hidden="true">
                    +
                  </span>
                  <div className="collab-wall-overlay">
                    <span className="collab-wall-brand">NEXT COLLABORATION</span>
                    <span className="collab-wall-empty-label">OPEN FOR PARTNERSHIPS</span>
                  </div>
                </div>
                <div className="collab-wall-caption">
                  <h3>Your Brand Could Be Next</h3>
                  <span>
                    LET’S COLLABORATE <span aria-hidden="true">→</span>
                  </span>
                </div>
              </Link>
            </article>
          </IdleSweepGrid>
        </section>

        <section className="collab-hero">
          <h1>
            Made
            <br />
            <em>together.</em>
          </h1>
          <p className="collab-intro">
            Creative collaborations can bring visual identity, campaign design, social content and video together in one project.
          </p>
          <div className="collab-hero-meta">
            <span>{String(projects.length).padStart(2, "0")} PUBLISHED PROJECTS</span>
            <span>BRAND COLLABORATIONS / MULTIDISCIPLINARY WORK</span>
          </div>
        </section>
      </main>

      <footer className="youtube-footer">
        <Link className="text-link" href="/#work">
          <span aria-hidden="true">←</span> Back to all selected work
        </Link>
        <p>
          © 2026 <span translate="no">LUCY PORTFOLIO®</span> — Shao Shiuan Wang. All rights reserved. Brand logos &amp; trademarks belong to their respective owners and are shown for portfolio purposes only.
        </p>
      </footer>
    </div>
  );
}
