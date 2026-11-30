import Link from "next/link";
import { youtubeFeaturedVideos, youtubeLatestVideos, youtubeUrl } from "../data";
import { getPublishedProjects } from "../../lib/projects";
import ThemeSwitcher from "../theme-switcher";

export const dynamic = "force-dynamic";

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
  } catch { return null; }
}

function youtubeThumbnail(url) {
  const embed = youtubeEmbed(url);
  const id = embed?.split("/embed/")[1];
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

function ChannelVideoCard({ video, index, label }) {
  const url = video.url || `https://www.youtube.com/watch?v=${video.id}`;
  return <article className="youtube-featured-card">
    <a className="youtube-card-media" href={url} target="_blank" rel="noreferrer" aria-label={`Play ${video.title} on YouTube`}>
      <img src={video.cover_url || `https://img.youtube.com/vi/${video.id}/hqdefault.jpg`} alt={`${video.title} video thumbnail`} loading="lazy" />
      <span>PLAY VIDEO ↗</span>
    </a>
    <p className="cms-kicker">{String(index + 1).padStart(2, "0")} / {video.published || label}</p>
    <h3>{video.title}</h3>
    <a href={url} target="_blank" rel="noreferrer">Watch on YouTube ↗</a>
  </article>;
}

export default async function YouTubePage() {
  const projects = await getPublishedProjects();
  const videoProjects = projects.filter((project) => project.categories?.includes("youtube"));
  const videoCount = youtubeLatestVideos.length + youtubeFeaturedVideos.length + videoProjects.reduce((count, project) => count + (project.video_file_urls?.length || 0) + (project.video_urls || []).filter((url) => youtubeEmbed(url)).length, 0);

  return <main className="youtube-page">
    <header className="cms-header"><Link className="cms-brand" href="/">LUCY PORTFOLIO<sup>®</sup></Link><nav className="youtube-nav"><Link href="/#work">Selected work</Link><Link href="/#about">About</Link><ThemeSwitcher /></nav></header>
    <section className="youtube-hero">
      <p className="eyebrow">Creator work / Video &amp; YouTube</p>
      <h1>Stories<br /><em>that travel.</em></h1>
      <p className="youtube-intro">Videos from Lucy Heading to The World and other creative projects. My YouTube channel is produced end-to-end.</p>
      <a className="youtube-channel-link" href={youtubeUrl} target="_blank" rel="noreferrer">Visit my YouTube channel ↗</a>
      <span className="youtube-issue">{String(videoCount).padStart(2, "0")} VIDEOS / {String(videoProjects.length).padStart(2, "0")} PROJECTS</span>
    </section>
    <section className="youtube-featured youtube-latest" aria-label="Latest six public videos from Lucy’s YouTube channel">
      <div className="youtube-section-heading"><p className="cms-kicker">LATEST UPLOADS / UPDATED 30 NOV 2026</p><h2>Latest videos</h2></div>
      <div className="youtube-featured-grid youtube-latest-grid">{youtubeLatestVideos.map((video, index) => <ChannelVideoCard key={video.id} video={video} index={index} label="YOUTUBE" />)}</div>
    </section>
    <section className="youtube-featured youtube-selected" aria-label="Selected videos with fixed covers">
      <div className="youtube-section-heading"><p className="cms-kicker">FIXED COVERS / SELECTED VIDEOS</p><h2>Selected videos</h2></div>
      <div className="youtube-featured-grid">{youtubeFeaturedVideos.map((video, index) => <ChannelVideoCard key={video.id} video={video} index={index} label="FEATURED" />)}</div>
    </section>
    {videoProjects.length ? <section className="youtube-project-list" aria-label="Published YouTube projects">
      <div className="youtube-section-heading"><p className="cms-kicker">MORE VIDEO PROJECTS</p><h2>Project wall</h2></div>
      <div className="youtube-featured-grid">{videoProjects.map((project, index) => {
        const youtubeUrls = (project.video_urls || []).map((url) => ({ url, embed: youtubeEmbed(url) })).filter((item) => item.embed);
        const thumbnail = project.cover_url || (youtubeUrls[0] && youtubeThumbnail(youtubeUrls[0].url));
        const target = youtubeUrls[0]?.url || `/projects/${project.slug}`;
        const external = Boolean(youtubeUrls[0]);
        return <article className="youtube-featured-card" key={project.id}>
          <a className={`youtube-card-media ${project.video_orientation === "vertical" ? "is-vertical" : ""}`} href={target} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined} aria-label={`Open ${project.title}`}>
            {thumbnail ? <img src={thumbnail} alt={`${project.title} video cover`} loading="lazy" /> : project.video_file_urls?.[0] ? <video src={project.video_file_urls[0].url} muted playsInline preload="metadata" /> : <span className="youtube-card-placeholder">{project.title}</span>}
            <span>{external ? "PLAY VIDEO ↗" : "VIEW PROJECT ↗"}</span>
          </a>
          <p className="cms-kicker">{String(index + 1).padStart(2, "0")} / {project.project_date || "VIDEO PROJECT"}</p>
          <h3>{project.title}</h3>
          {project.description && <p className="youtube-card-description">{project.description}</p>}
          <Link href={`/projects/${project.slug}`}>View project details ↗</Link>
        </article>;
      })}</div>
    </section> : <section className="youtube-empty"><p className="cms-kicker">PROJECTS / VIDEO &amp; YOUTUBE</p><p>Newly published video projects tagged “Video &amp; YouTube” will be added here automatically.</p></section>}
    <footer className="youtube-footer"><Link className="text-link" href="/#work">← Back to all selected work</Link><p>© 2026 LUCY PORTFOLIO® — By Shao Shiuan Wang</p></footer>
  </main>;
}
