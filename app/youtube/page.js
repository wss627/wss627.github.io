import Link from "next/link";
import { youtubeFeaturedVideos, youtubeUrl } from "../data";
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

function VideoEmbed({ src, title, vertical = false }) {
  return <div className={`youtube-embed ${vertical ? "is-vertical" : ""}`}><iframe src={src} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" /></div>;
}

export default async function YouTubePage() {
  const projects = await getPublishedProjects();
  const videoProjects = projects.filter((project) => project.categories?.includes("youtube"));
  const videoCount = youtubeFeaturedVideos.length + videoProjects.reduce((count, project) => count + (project.video_file_urls?.length || 0) + (project.video_urls || []).filter((url) => youtubeEmbed(url)).length, 0);

  return <main className="youtube-page">
    <header className="cms-header"><Link className="cms-brand" href="/">LUCY STUDIO<sup>®</sup></Link><nav className="youtube-nav"><Link href="/#work">Selected work</Link><Link href="/#about">About</Link><ThemeSwitcher /></nav></header>
    <section className="youtube-hero">
      <p className="eyebrow">Creator work / Video &amp; YouTube</p>
      <h1>Stories<br /><em>that travel.</em></h1>
      <p className="youtube-intro">Videos from Lucy Heading to The World and other creative projects. My YouTube channel is produced end-to-end.</p>
      <a className="youtube-channel-link" href={youtubeUrl} target="_blank" rel="noreferrer">Visit my YouTube channel ↗</a>
      <span className="youtube-issue">{String(videoCount).padStart(2, "0")} VIDEOS / {String(videoProjects.length).padStart(2, "0")} PROJECTS</span>
    </section>
    <section className="youtube-featured" aria-label="Featured videos from Lucy’s YouTube channel">
      <div className="youtube-section-heading"><p className="cms-kicker">LATEST FROM THE CHANNEL</p><h2>Selected videos</h2></div>
      <div className="youtube-featured-grid">{youtubeFeaturedVideos.map((video, index) => <article className="youtube-featured-card" key={video.id}>
        <VideoEmbed src={`https://www.youtube-nocookie.com/embed/${video.id}`} title={video.title} />
        <p className="cms-kicker">{String(index + 1).padStart(2, "0")} / YOUTUBE</p>
        <h3>{video.title}</h3>
        <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">Watch on YouTube ↗</a>
      </article>)}</div>
    </section>
    {videoProjects.length ? <section className="youtube-project-list" aria-label="Published YouTube projects">
      {videoProjects.map((project, index) => {
        const youtubeUrls = (project.video_urls || []).map((url) => ({ url, embed: youtubeEmbed(url) })).filter((item) => item.embed);
        const hasMedia = (project.video_file_urls?.length || 0) + youtubeUrls.length > 0;
        return <article className="youtube-project" key={project.id}>
          <div className="youtube-project-heading"><p className="cms-kicker">{String(index + 1).padStart(2, "0")} / {project.project_date || "VIDEO PROJECT"}</p><h2>{project.title}</h2>{project.description && <p>{project.description}</p>}<Link className="text-link" href={`/projects/${project.slug}`}>View project details ↗</Link></div>
          <div className="youtube-media-grid">
            {project.video_file_urls?.map((video) => <video className={`youtube-uploaded-video ${project.video_orientation === "vertical" ? "is-vertical" : ""}`} key={video.path} controls playsInline preload="metadata"><source src={video.url} /></video>)}
            {youtubeUrls.map((video) => <VideoEmbed key={video.url} src={video.embed} title={`${project.title} on YouTube`} vertical={project.video_orientation === "vertical"} />)}
            {!hasMedia && project.cover_url && <Link className="youtube-project-cover" href={`/projects/${project.slug}`}><img src={project.cover_url} alt={`${project.title} cover`} /><span>Open project to view media ↗</span></Link>}
          </div>
        </article>;
      })}
    </section> : <section className="youtube-empty"><p className="cms-kicker">PROJECTS / VIDEO &amp; YOUTUBE</p><p>Newly published video projects tagged “Video &amp; YouTube” will be added here automatically.</p></section>}
    <footer className="youtube-footer"><Link className="text-link" href="/#work">← Back to all selected work</Link><p>© 2026 LUCY STUDIO® — By Shao Shiuan Wang</p></footer>
  </main>;
}
