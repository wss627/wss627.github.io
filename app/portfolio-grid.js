"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { portfolioCategories } from "./data";

export default function PortfolioGrid({ projects }) {
  const [activeCategory, setActiveCategory] = useState("all");
  const visibleProjects = useMemo(() => activeCategory === "all"
    ? projects
    : projects.filter((project) => project.categories?.includes(activeCategory)), [activeCategory, projects]);

  return <>
    <div className="portfolio-filter-bar" aria-label="Filter projects by discipline">
      <div className="portfolio-filters" role="group" aria-label="Project categories">
        <button type="button" className={activeCategory === "all" ? "is-active" : ""} aria-pressed={activeCategory === "all"} onClick={() => setActiveCategory("all")}>All Projects</button>
        {portfolioCategories.map((category) => category.slug === "brand-collaborations"
          ? <Link key={category.slug} className="portfolio-filter-link" href="/brand-collaborations">{category.label}</Link>
          : <button key={category.slug} type="button" className={activeCategory === category.slug ? "is-active" : ""} aria-pressed={activeCategory === category.slug} onClick={() => setActiveCategory(category.slug)}>{category.label}</button>)}
      </div>
      <span className="portfolio-count">{String(visibleProjects.length).padStart(2, "0")} PROJECTS</span>
    </div>
    {activeCategory === "youtube" && <Link className="portfolio-category-link" href="/youtube">Open the YouTube video page ↗</Link>}
    <div className="editorial-project-grid" aria-live="polite">
      {visibleProjects.map((project) => {
        const href = project.cms ? `/projects/${project.slug}` : project.url;
        const video = project.video_files?.[0] || null;
        const mediaRatio = project.media_ratio || "landscape";
        return <article className={`editorial-project ratio-${mediaRatio}`} key={project.cms ? project.id : project.slug}>
          <a className={`editorial-project-media ${project.theme ? `case-${project.theme}` : ""}`} href={href} target={project.external ? "_blank" : undefined} rel={project.external ? "noreferrer" : undefined} aria-label={`View ${project.title}`}>
            {project.cover_url && <img className="editorial-project-cover" src={project.cover_url} alt={`${project.title} project cover`} loading="lazy" />}
            {!project.cover_url && video && <video className="editorial-project-cover" src={video.url} muted playsInline preload="metadata" />}
            {!project.cover_url && !video && <div className="editorial-artwork"><span>{project.graphic}</span><i>{project.n}</i></div>}
            <span className="editorial-project-index">{project.n}</span>
            {(video || project.video_files?.length || project.external_videos?.length) > 0 && <span className="editorial-media-badge">VIDEO / {String((project.video_files?.length || 0) + (project.external_videos?.length || 0)).padStart(2, "0")}</span>}
            <span className="editorial-view">View project ↗</span>
          </a>
          <div className="editorial-project-info">
            <div><h3>{project.title}</h3><p>{[project.client, project.period].filter(Boolean).join(" / ")}</p></div>
            <div className="project-category-tags">{project.categories?.map((category) => <span key={category}>{portfolioCategories.find((item) => item.slug === category)?.label || category}</span>)}</div>
          </div>
        </article>;
      })}
      {visibleProjects.length === 0 && <p className="portfolio-empty">No published projects in this category yet.</p>}
    </div>
  </>;
}
