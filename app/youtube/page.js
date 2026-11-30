import Link from "next/link";
import {
  getImageDimensions,
  youtubeFeaturedVideos,
  youtubeLastUpdatedIso,
  youtubeLatestVideos,
  youtubeUrl,
} from "../data";
import { getPublishedProjects } from "../../lib/projects";
import ThemeSwitcher from "../theme-switcher";

export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatIsoDate(iso) {
  if (!iso) return "";
  try {
    return dateFormatter.format(new Date(`${iso}T00:00:00Z`)).toUpperCase();
  } catch {
    return iso;
  }
}

function youtubeEmbed(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== "https:" || !(host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com"))) return null;
    const parts = parsed.pathname.split("/").filter(Boolean);
    const id = host === "youtu.be"
      ? parts[0]
      : parsed.searchParams.get("v") || ((["embed", "shorts", "live"].includes(parts[0])) ? parts[1] : null);
    return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : null;
  } catch {
    return null;
  }
}

function youtubeThumbnail(url) {
  const embed = youtubeEmbed(url);
  const id = embed?.split("/embed/")[1];
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

function ChannelVideoCard({ video, index, label, priority = false }) {
  const url = video.url || `https://www.youtube.com/watch?v=${video.id}`;
  const coverSrc = video.cover_url || `https://img.youtube.com/vi/${video.id}/hqdefault.jpg`;
  const dims = getImageDimensions(coverSrc, { width: 480, height: 360 });
  const dateLabel = video.published_at ? formatIsoDate(video.published_at) : video.published || label;

  return (
    <article className="youtube-featured-card">
      <a
        className="youtube-card-media"
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Play ${video.title} on YouTube`}
      >
        <img
          src={coverSrc}
          alt={`${video.title} video thumbnail`}
          width={dims.width}
          height={dims.height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority && index === 0 ? "high" : undefined}
        />
        <span>
          PLAY VIDEO <span aria-hidden="true">↗</span>
        </span>
      </a>
      <p className="cms-kicker">
        {String(index + 1).padStart(2, "0")} / {dateLabel}
      </p>
      <h3>{video.title}</h3>
      <a href={url} target="_blank" rel="noreferrer">
        Watch on YouTube <span aria-hidden="true">↗</span>
      </a>
    </article>
  );
}

export default async function YouTubePage() {
  const projects = await getPublishedProjects();
  const videoProjects = projects.filter((project) => project.categories?.includes("youtube"));
  const videoCount =
    youtubeLatestVideos.length +
    youtubeFeaturedVideos.length +
    videoProjects.reduce(
      (count, project) =>
        count + (project.video_file_urls?.length || 0) + (project.video_urls || []).filter((url) => youtubeEmbed(url)).length,
      0
    );

  return (
    <div className="page-shell youtube-page">
      <header className="cms-header">
        <Link className="cms-brand" href="/" translate="no">
          LUCY PORTFOLIO<sup>®</sup>
        </Link>
        <nav className="youtube-nav" aria-label="Main navigation">
          <Link href="/#work">Selected work</Link>
          <Link href="/#about">About</Link>
          <ThemeSwitcher />
        </nav>
      </header>
      <main id="main-content">
        <section className="youtube-hero">
          <p className="eyebrow">Creator work / Video &amp; YouTube</p>
          <h1>
            Stories
            <br />
            <em>that travel.</em>
          </h1>
          <p className="youtube-intro">
            Videos from <span translate="no">Lucy Heading to The World</span> and other creative projects. My YouTube channel is produced end-to-end.
          </p>
          <a className="youtube-channel-link" href={youtubeUrl} target="_blank" rel="noreferrer">
            Visit my YouTube channel <span aria-hidden="true">↗</span>
          </a>
          <span className="youtube-issue">
            {String(videoCount).padStart(2, "0")} VIDEOS / {String(videoProjects.length).padStart(2, "0")} PROJECTS
          </span>
        </section>
        <section className="youtube-featured youtube-latest" aria-label="Latest six public videos from Lucy’s YouTube channel">
          <div className="youtube-section-heading">
            <p className="cms-kicker">LATEST UPLOADS / UPDATED {formatIsoDate(youtubeLastUpdatedIso)}</p>
            <h2>Latest Videos</h2>
          </div>
          <div className="youtube-featured-grid youtube-latest-grid">
            {youtubeLatestVideos.map((video, index) => (
              <ChannelVideoCard key={video.id} video={video} index={index} label="YOUTUBE" priority={index < 3} />
            ))}
          </div>
        </section>
        <section className="youtube-featured youtube-selected" aria-label="Selected videos with fixed covers">
          <div className="youtube-section-heading">
            <p className="cms-kicker">FIXED COVERS / SELECTED VIDEOS</p>
            <h2>Selected Videos</h2>
          </div>
          <div className="youtube-featured-grid">
            {youtubeFeaturedVideos.map((video, index) => (
              <ChannelVideoCard key={video.id} video={video} index={index} label="FEATURED" />
            ))}
          </div>
        </section>
        {videoProjects.length ? (
          <section className="youtube-project-list" aria-label="Published YouTube projects">
            <div className="youtube-section-heading">
              <p className="cms-kicker">MORE VIDEO PROJECTS</p>
              <h2>Project Wall</h2>
            </div>
            <div className="youtube-featured-grid">
              {videoProjects.map((project, index) => {
                const youtubeUrls = (project.video_urls || [])
                  .map((url) => ({ url, embed: youtubeEmbed(url) }))
                  .filter((item) => item.embed);
                const thumbnail = project.cover_url || (youtubeUrls[0] && youtubeThumbnail(youtubeUrls[0].url));
                const thumbDims = getImageDimensions(thumbnail, { width: 1280, height: 720 });
                const target = youtubeUrls[0]?.url || `/projects/${project.slug}`;
                const external = Boolean(youtubeUrls[0]);
                const mediaInner = (
                  <>
                    {thumbnail ? (
                      <img
                        src={thumbnail}
                        alt={`${project.title} video cover`}
                        width={thumbDims.width}
                        height={thumbDims.height}
                        loading="lazy"
                      />
                    ) : project.video_file_urls?.[0] ? (
                      <video
                        src={project.video_file_urls[0].url}
                        muted
                        playsInline
                        preload="metadata"
                        aria-hidden="true"
                        tabIndex={-1}
                      />
                    ) : (
                      <span className="youtube-card-placeholder">{project.title}</span>
                    )}
                    <span>
                      {external ? (
                        <>
                          PLAY VIDEO <span aria-hidden="true">↗</span>
                        </>
                      ) : (
                        <>
                          VIEW PROJECT <span aria-hidden="true">→</span>
                        </>
                      )}
                    </span>
                  </>
                );

                return (
                  <article className="youtube-featured-card" key={project.id}>
                    {external ? (
                      <a
                        className={`youtube-card-media ${project.video_orientation === "vertical" ? "is-vertical" : ""}`}
                        href={target}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open ${project.title}`}
                      >
                        {mediaInner}
                      </a>
                    ) : (
                      <Link
                        className={`youtube-card-media ${project.video_orientation === "vertical" ? "is-vertical" : ""}`}
                        href={target}
                        aria-label={`Open ${project.title}`}
                      >
                        {mediaInner}
                      </Link>
                    )}
                    <p className="cms-kicker">
                      {String(index + 1).padStart(2, "0")} / {project.project_date || "VIDEO PROJECT"}
                    </p>
                    <h3>{project.title}</h3>
                    {project.description && <p className="youtube-card-description">{project.description}</p>}
                    <Link href={`/projects/${project.slug}`}>
                      View project details <span aria-hidden="true">→</span>
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="youtube-empty">
            <p className="cms-kicker">PROJECTS / VIDEO &amp; YOUTUBE</p>
            <p>Newly published video projects tagged “Video &amp; YouTube” will be added here automatically.</p>
          </section>
        )}
      </main>
      <footer className="youtube-footer">
        <Link className="text-link" href="/#work">
          <span aria-hidden="true">←</span> Back to all selected work
        </Link>
        <p>
          © 2026 <span translate="no">LUCY PORTFOLIO®</span> — Shao Shiuan Wang. All rights reserved. Original video and visual content may not be reproduced without permission.
        </p>
      </footer>
    </div>
  );
}
