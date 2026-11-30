import Link from "next/link";
import { notFound } from "next/navigation";
import { getImageDimensions, portfolioCategories } from "../../data";
import { getPublishedProject } from "../../../lib/projects";
import ThemeSwitcher from "../../theme-switcher";

export const dynamic = "force-dynamic";

function videoEmbed(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com")) {
      const id =
        host === "youtu.be"
          ? parsed.pathname.split("/").filter(Boolean)[0]
          : parsed.searchParams.get("v") || parsed.pathname.split("/").filter(Boolean).at(-1);
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null;
    }
    if (host === "vimeo.com" || host.endsWith(".vimeo.com")) {
      const id = parsed.pathname.split("/").filter(Boolean).at(-1);
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function platformName(url) {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    if (host === "youtu.be" || host.endsWith("youtube.com")) return "YouTube";
    if (host.endsWith("vimeo.com")) return "Vimeo";
    if (host.endsWith("instagram.com")) return "Instagram";
    if (host.endsWith("tiktok.com")) return "TikTok";
    return host;
  } catch {
    return "Watch video";
  }
}

export default async function ProjectPage({ params }) {
  const { slug } = await params;
  const project = await getPublishedProject(slug);
  if (!project) notFound();

  const categoryLabels = project.categories.map(
    (category) => portfolioCategories.find((item) => item.slug === category)?.label || category
  );
  const coverDims = getImageDimensions(project.cover_url, { width: 1600, height: 1067 });
  const galleryImages = (project.gallery_urls || []).filter((image) => image.url);
  const hasMeta = Boolean(project.role || project.tools?.length > 0);

  return (
    <div className="page-shell project-detail">
      <header className="cms-header">
        <Link className="cms-brand" href="/" translate="no">
          LUCY PORTFOLIO<sup>®</sup>
        </Link>
        <Link className="cms-back" href="/#work">
          <span aria-hidden="true">←</span> Selected work
        </Link>
        <ThemeSwitcher />
      </header>
      <main id="main-content">
        <article>
          <p className="cms-kicker">
            {categoryLabels.join(" / ")}
            {project.project_date ? ` / ${project.project_date}` : ""}
          </p>
          <h1>{project.title}</h1>
          {project.client && <p className="detail-client">{project.client}</p>}
          {project.cover_url && (
            <img
              className="detail-cover"
              src={project.cover_url}
              alt={`${project.title} cover`}
              width={coverDims.width}
              height={coverDims.height}
              fetchPriority="high"
            />
          )}
          {project.description && <p className="detail-description">{project.description}</p>}
          {hasMeta && (
            <div className="detail-meta">
              {project.role && (
                <div>
                  <span>ROLE</span>
                  <strong>{project.role}</strong>
                </div>
              )}
              {project.tools?.length > 0 && (
                <div>
                  <span>TOOLS</span>
                  <strong>{project.tools.join(" / ")}</strong>
                </div>
              )}
            </div>
          )}
          {project.video_file_urls.map((video, idx) => (
            <figure className="detail-video-wrap" key={video.path}>
              <video
                className={`detail-video ${project.video_orientation === "vertical" ? "is-vertical" : ""}`}
                controls
                playsInline
                preload="metadata"
                aria-label={`${project.title} video ${idx + 1}`}
              >
                <source src={video.url} />
                {video.captions_url && <track kind="captions" src={video.captions_url} label="English" srcLang="en" />}
              </video>
            </figure>
          ))}
          {project.video_urls.map((url) => {
            const embed = videoEmbed(url);
            return embed ? (
              <div className={`detail-embed ${project.video_orientation === "vertical" ? "is-vertical" : ""}`} key={url}>
                <iframe
                  src={embed}
                  title={`${project.title} on ${platformName(url)}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            ) : (
              <a className="detail-video-link" href={url} key={url} target="_blank" rel="noreferrer">
                Watch on {platformName(url)} <span aria-hidden="true">↗</span>
              </a>
            );
          })}
          {galleryImages.length > 0 && (
            <div className="detail-gallery">
              {galleryImages.map((image, index) => {
                const imgDims = getImageDimensions(image.url, { width: 1200, height: 900 });
                return (
                  <img
                    key={image.path}
                    src={image.url}
                    alt={`${project.title} gallery image ${index + 1}`}
                    width={imgDims.width}
                    height={imgDims.height}
                    loading="lazy"
                  />
                );
              })}
            </div>
          )}
        </article>
      </main>
      <footer className="cms-foot">
        © 2026 <span translate="no">LUCY PORTFOLIO®</span> — Shao Shiuan Wang. All rights reserved. Client logos &amp; trademarks belong to their respective owners and are shown for portfolio purposes only.
      </footer>
    </div>
  );
}
