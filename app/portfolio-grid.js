"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { featuredBrandCollaborations, portfolioCategories, youtubeFeaturedVideos } from "./data";

export default function PortfolioGrid({ projects }) {
  const [activeCategory, setActiveCategory] = useState("all");
  const visibleProjects = useMemo(() => {
    if (activeCategory === "all") return projects;
    if (activeCategory === "youtube") {
      const cmsHighlights = projects.filter((project) => project.cms && project.categories?.includes(activeCategory)).slice(0, 3);
      const selectedProjects = cmsHighlights;
      const selectedUrls = new Set(selectedProjects.flatMap((project) => project.external_videos || []));
      const videoHighlights = youtubeFeaturedVideos
        .filter((video) => !selectedUrls.has(video.url || `https://www.youtube.com/watch?v=${video.id}`))
        .slice(0, Math.max(0, 3 - selectedProjects.length))
        .map((video) => {
          const url = video.url || `https://www.youtube.com/watch?v=${video.id}`;
          return {
            ...video,
            slug: `youtube-${video.id}`,
            url,
            cover_url: video.cover_url || `https://img.youtube.com/vi/${video.id}/hqdefault.jpg`,
            client: "Lucy Heading to The World",
            graphic: "VIDEO / STORIES",
            categories: [activeCategory],
            media_ratio: "landscape",
            external: true,
          };
        });
      return [...selectedProjects, ...videoHighlights].map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
    }
    if (activeCategory !== "brand-collaborations") {
      const filteredProjects = projects.filter((project) => project.categories?.includes(activeCategory));
      if (activeCategory === "social-media") {
        return filteredProjects
          .sort((a, b) => Number(b.slug === "lucy-heading-to-the-world") - Number(a.slug === "lucy-heading-to-the-world"))
          .map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
      }
      return filteredProjects;
    }

    const cmsHighlights = projects.filter((project) => project.cms && project.categories?.includes(activeCategory)).slice(0, 3);
    const cmsUrls = new Set(cmsHighlights.flatMap((project) => project.external_videos || []));
    const reelHighlights = featuredBrandCollaborations
      .filter((reel) => !cmsUrls.has(reel.url))
      .slice(0, Math.max(0, 3 - cmsHighlights.length))
      .map((reel) => ({ ...reel, slug: reel.url, client: reel.brand, external_videos: [reel.url], external: true, categories: [activeCategory], media_ratio: "square" }));
    return [...cmsHighlights, ...reelHighlights].map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
  }, [activeCategory, projects]);

  return <>
    <div className="portfolio-filter-bar" aria-label="Filter projects by discipline">
      <div className="portfolio-filters" role="group" aria-label="Project categories">
        <button type="button" className={activeCategory === "all" ? "is-active" : ""} aria-pressed={activeCategory === "all"} onClick={() => setActiveCategory("all")}>All Projects</button>
        {portfolioCategories.map((category) => <button key={category.slug} type="button" className={activeCategory === category.slug ? "is-active" : ""} aria-pressed={activeCategory === category.slug} onClick={() => setActiveCategory(category.slug)}>{category.label}</button>)}
      </div>
      <span className="portfolio-count">{String(visibleProjects.length).padStart(2, "0")} PROJECTS</span>
    </div>
    {activeCategory === "youtube" && <Link className="portfolio-category-link portfolio-view-all" href="/youtube">Open the YouTube video page ↗</Link>}
    {activeCategory === "brand-collaborations" && <Link className="portfolio-category-link portfolio-view-all" href="/brand-collaborations">View all brand collaborations ↗</Link>}
    <div className="editorial-project-grid" aria-live="polite">
      {visibleProjects.map((project) => {
        const href = project.cms ? `/projects/${project.slug}` : project.url;
        const video = project.video_files?.[0] || null;
        const mediaRatio = project.media_ratio || "landscape";
        return <article className={`editorial-project ratio-${mediaRatio}`} key={project.cms ? project.id : project.slug || project.url}>
          <a className={`editorial-project-media ${project.theme ? `case-${project.theme}` : ""}`} href={href} target={project.external ? "_blank" : undefined} rel={project.external ? "noreferrer" : undefined} aria-label={`View ${project.title}`}>
            {project.cover_url && <img className="editorial-project-cover" src={project.cover_url} alt={`${project.title} project cover`} loading="lazy" />}
            {!project.cover_url && video && <video className="editorial-project-cover" src={video.url} muted playsInline preload="metadata" />}
            {!project.cover_url && !video && <div className="editorial-artwork"><span>{project.graphic}</span><i>{project.n}</i></div>}
            <span className="editorial-project-index">{project.n}</span>
            {(video || project.video_files?.length || project.external_videos?.length) > 0 && <span className="editorial-media-badge">VIDEO / {String((project.video_files?.length || 0) + (project.external_videos?.length || 0)).padStart(2, "0")}</span>}
            <span className="editorial-view">View project ↗</span>
          </a>
          <div className="editorial-project-info">
            <div><h3>{project.title}</h3>{project.english_title && <p className="project-english-title">{project.english_title}</p>}<p>{[project.client, project.period].filter(Boolean).join(" / ")}</p></div>
            <div className="project-category-tags">{project.categories?.map((category) => <span key={category}>{portfolioCategories.find((item) => item.slug === category)?.label || category}</span>)}</div>
          </div>
        </article>;
      })}
      {visibleProjects.length === 0 && <p className="portfolio-empty">No published projects in this category yet.</p>}
    </div>
  </>;
}
