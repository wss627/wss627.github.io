"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { featuredBrandCollaborations, portfolioCategories, youtubeFeaturedVideos } from "./data";
import ViewCounter from "./brand-collaborations/view-counter";

function parseStatToken(raw) {
  const match = String(raw || "").match(/^([^0-9]*)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const [, prefix, numStr, suffix] = match;
  const hasCommas = numStr.includes(",");
  const cleanNum = numStr.replaceAll(",", "");
  const decimals = cleanNum.includes(".") ? cleanNum.split(".")[1].length : 0;
  return { prefix, target: Number(cleanNum), decimals, hasCommas, suffix };
}

function AnimatedStatNumber({ value, delay = 0, duration = 1250, as = "strong" }) {
  const parsed = useMemo(() => parseStatToken(value), [value]);
  const elementRef = useRef(null);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!parsed) {
      setDisplay(value);
      return undefined;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return undefined;
    }

    const { prefix, target, decimals, hasCommas, suffix } = parsed;
    const smoothDecimals = decimals > 0 ? decimals : target <= 20 ? 1 : 0;
    const formatValue = (current, done) => {
      if (done) return value;
      const formatted = smoothDecimals > 0
        ? current.toFixed(smoothDecimals)
        : hasCommas
          ? Math.round(current).toLocaleString("en-US")
          : String(Math.round(current));
      return `${prefix}${formatted}${suffix}`;
    };

    let frameId;
    let timerId;
    let startedAnimation = false;

    const run = () => {
      if (startedAnimation) return;
      startedAnimation = true;
      setDisplay(formatValue(0, false));
      timerId = window.setTimeout(() => {
        const startTime = performance.now();
        const step = (now) => {
          const progress = Math.min((now - startTime) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          const current = target * eased;
          setDisplay(formatValue(current, progress >= 1));
          if (progress < 1) frameId = requestAnimationFrame(step);
        };
        frameId = requestAnimationFrame(step);
      }, delay);
    };

    const node = elementRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      run();
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            run();
            observer.disconnect();
          }
        },
        { threshold: 0.2 },
      );
      observer.observe(node);
      return () => {
        observer.disconnect();
        window.clearTimeout(timerId);
        cancelAnimationFrame(frameId);
      };
    }

    return () => {
      window.clearTimeout(timerId);
      cancelAnimationFrame(frameId);
    };
  }, [parsed, value, delay, duration]);

  const Tag = as;
  return <Tag ref={elementRef} className="is-tabular-num">{display}</Tag>;
}

export default function PortfolioGrid({ projects, collabViewCounts = {} }) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [tabTransitionCount, setTabTransitionCount] = useState(0);
  const [selectedProject, setSelectedProject] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const handleSelectCategory = (slug) => {
    setActiveCategory(slug);
    setTabTransitionCount((count) => count + 1);
  };
  const tabTransitionKey = `${activeCategory}-${tabTransitionCount}`;

  const selectedGallery = selectedProject?.gallery || [];

  useEffect(() => {
    setActiveImageIndex(0);
  }, [selectedProject]);

  useEffect(() => {
    if (!selectedProject) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const galleryLength = selectedProject.gallery?.length || 0;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSelectedProject(null);
      if (galleryLength > 1 && event.key === "ArrowRight") {
        setActiveImageIndex((current) => (current + 1) % galleryLength);
      }
      if (galleryLength > 1 && event.key === "ArrowLeft") {
        setActiveImageIndex((current) => (current - 1 + galleryLength) % galleryLength);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedProject]);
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
      if (activeCategory === "graphic-design") {
        const pinnedOrder = ["donut-postcard", "cafe-humble", "mushroom-farm"];
        return [...filteredProjects]
          .sort((a, b) => {
            const rankA = pinnedOrder.includes(a.slug) ? pinnedOrder.indexOf(a.slug) : pinnedOrder.length;
            const rankB = pinnedOrder.includes(b.slug) ? pinnedOrder.indexOf(b.slug) : pinnedOrder.length;
            return rankA - rankB;
          })
          .map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
      }
      if (activeCategory === "branding") {
        const pinnedOrder = ["shiny-handmade", "cafe-humble", "mushroom-farm"];
        return [...filteredProjects]
          .sort((a, b) => {
            const rankA = pinnedOrder.includes(a.slug) ? pinnedOrder.indexOf(a.slug) : pinnedOrder.length;
            const rankB = pinnedOrder.includes(b.slug) ? pinnedOrder.indexOf(b.slug) : pinnedOrder.length;
            return rankA - rankB;
          })
          .map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
      }
      if (activeCategory === "social-media") {
        const pinnedOrder = ["ietaiwan-podcast", "lucy-heading-to-the-world", "kilmainham-gaol-books"];
        return [...filteredProjects]
          .sort((a, b) => {
            const rankA = pinnedOrder.includes(a.slug) ? pinnedOrder.indexOf(a.slug) : pinnedOrder.length;
            const rankB = pinnedOrder.includes(b.slug) ? pinnedOrder.indexOf(b.slug) : pinnedOrder.length;
            return rankA - rankB;
          })
          .map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
      }
      if (activeCategory === "digital-marketing") {
        const pinnedOrder = [
          "organic-content-growth",
          "retail-product-and-campaign-design",
          "investor-website-redesign",
          "travel-campaign-content",
        ];
        return [...filteredProjects]
          .sort((a, b) => {
            const rankA = pinnedOrder.includes(a.slug) ? pinnedOrder.indexOf(a.slug) : pinnedOrder.length;
            const rankB = pinnedOrder.includes(b.slug) ? pinnedOrder.indexOf(b.slug) : pinnedOrder.length;
            return rankA - rankB;
          })
          .map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
      }
      return filteredProjects.map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
    }

    const cmsHighlights = projects.filter((project) => project.cms && project.categories?.includes(activeCategory)).slice(0, 3);
    const cmsUrls = new Set(cmsHighlights.flatMap((project) => project.external_videos || []));
    const reelHighlights = featuredBrandCollaborations
      .filter((reel) => !cmsUrls.has(reel.url))
      .slice(0, Math.max(0, 3 - cmsHighlights.length))
      .map((reel) => ({
        ...reel,
        slug: reel.url,
        client: reel.brand,
        view_count: collabViewCounts[reel.url] ?? reel.view_count ?? null,
        external_videos: [reel.url],
        external: true,
        categories: [activeCategory],
        media_ratio: "square",
      }));
    return [...cmsHighlights, ...reelHighlights].map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
  }, [activeCategory, projects, collabViewCounts]);

  return <>
    <div className="portfolio-filter-bar" aria-label="Filter projects by discipline">
      <div className="portfolio-filters" role="group" aria-label="Project categories">
        <button type="button" className={activeCategory === "all" ? "is-active" : ""} aria-pressed={activeCategory === "all"} onClick={() => handleSelectCategory("all")}>All Projects</button>
        {portfolioCategories.map((category) => <button key={category.slug} type="button" className={activeCategory === category.slug ? "is-active" : ""} aria-pressed={activeCategory === category.slug} onClick={() => handleSelectCategory(category.slug)}>{category.label}</button>)}
      </div>
      <span className="portfolio-count" key={`count-${tabTransitionKey}`}>{String(visibleProjects.length).padStart(2, "0")} PROJECTS</span>
    </div>
    {activeCategory === "youtube" && <Link key={`cta-${tabTransitionKey}`} className="portfolio-category-link portfolio-view-all is-tab-reveal" href="/youtube">Open the YouTube video page ↗</Link>}
    {activeCategory === "brand-collaborations" && <Link key={`cta-${tabTransitionKey}`} className="portfolio-category-link portfolio-view-all is-tab-reveal" href="/brand-collaborations">View all brand collaborations ↗</Link>}
    <div key={tabTransitionKey} className={`editorial-project-grid ${activeCategory === "brand-collaborations" ? "is-brand-collab-grid" : ""}`} aria-live="polite">
      {visibleProjects.map((project, index) => {
        const href = project.cms ? `/projects/${project.slug}` : project.url || null;
        const video = project.video_files?.[0] || null;
        const mediaRatio = project.media_ratio || "landscape";
        const hasViewMetric = project.view_count !== undefined && project.view_count !== null;
        const mediaClassName = `editorial-project-media ${project.theme ? `case-${project.theme}` : ""}`;
        const mediaContent = <>
          {project.cover_url && <img className="editorial-project-cover" style={project.cover_position ? { objectPosition: project.cover_position } : undefined} src={project.cover_url} alt={`${project.title} project cover`} loading="lazy" />}
          {!project.cover_url && video && <video className="editorial-project-cover" src={video.url} muted playsInline preload="metadata" />}
          {!project.cover_url && !video && <span className="editorial-artwork"><span>{project.graphic}</span><i>{project.n}</i></span>}
          <span className="editorial-project-index">{project.n}</span>
          {(video || project.video_files?.length || project.external_videos?.length) > 0 ? (
            <span className="editorial-media-badge">VIDEO / {String((project.video_files?.length || 0) + (project.external_videos?.length || 0)).padStart(2, "0")}</span>
          ) : project.reels_gallery?.length > 0 ? (
            <span className="editorial-media-badge">REELS / {String(project.reels_gallery.length).padStart(2, "0")}</span>
          ) : project.gallery?.length > 1 ? (
            <span className="editorial-media-badge">GALLERY / {String(project.gallery.length).padStart(2, "0")}</span>
          ) : null}
          <span className="editorial-view">{href ? "View project ↗" : "View project"}</span>
        </>;
        return <article className={`editorial-project ratio-${mediaRatio} ${hasViewMetric ? "has-view-metric" : ""}`} style={{ animationDelay: `${Math.min(index, 8) * 65}ms` }} key={`${tabTransitionKey}-${project.cms ? project.id : project.slug || project.url}`}>
          {href ? (
            <a className={mediaClassName} href={href} target={project.external ? "_blank" : undefined} rel={project.external ? "noreferrer" : undefined} aria-label={`View ${project.title}`}>
              {mediaContent}
            </a>
          ) : (
            <button type="button" className={`${mediaClassName} is-modal-trigger`} onClick={() => setSelectedProject(project)} aria-label={`View details for ${project.title}`}>
              {mediaContent}
            </button>
          )}
          <div className={`editorial-project-info ${hasViewMetric ? "has-view-metric" : ""}`}>
            <div className="editorial-project-meta"><h3>{project.title}</h3>{project.english_title && <p className="project-english-title">{project.english_title}</p>}<p>{[project.client, project.period].filter(Boolean).join(" / ")}</p></div>
            <div className="editorial-project-aside">
              <div className="project-category-tags">{project.categories?.map((category) => <span key={category}>{portfolioCategories.find((item) => item.slug === category)?.label || category}</span>)}</div>
              {hasViewMetric && (
                <div className="project-view-metric" aria-label={`${Number(project.view_count).toLocaleString("en-US")} views`}>
                  <ViewCounter key={`${tabTransitionKey}-${project.slug}`} count={project.view_count} className="project-view-count" suffix="" delay={index * 160} />
                  <span className="project-view-label">VIEWS</span>
                </div>
              )}
            </div>
          </div>
        </article>;
      })}
      {visibleProjects.length === 0 && <p className="portfolio-empty">No published projects in this category yet.</p>}
    </div>
    {selectedProject && (
      <div className="project-modal-backdrop" role="presentation" onClick={() => setSelectedProject(null)}>
        <div className={`project-modal ${selectedGallery.length > 0 || selectedProject.reels_gallery?.length > 0 ? "has-gallery" : ""}`} role="dialog" aria-modal="true" aria-labelledby="project-modal-title" onClick={(event) => event.stopPropagation()}>
          <div className="project-modal-head">
            <span className="project-modal-kicker">
              {selectedProject.n} / {(selectedProject.categories || []).map((category) => portfolioCategories.find((item) => item.slug === category)?.label || category).join(" · ")}
            </span>
            <button type="button" className="project-modal-close" onClick={() => setSelectedProject(null)} aria-label="Close project details">Close ×</button>
          </div>
          <div className="project-modal-body">
            <h3 id="project-modal-title">{selectedProject.title}</h3>
            {selectedProject.client && <p className="project-modal-client">{selectedProject.client}</p>}
            {selectedGallery.length > 0 ? (
              <div className="project-modal-gallery">
                <div className="project-modal-stage">
                  <img
                    className="project-modal-stage-img"
                    src={selectedGallery[activeImageIndex]?.src}
                    alt={selectedGallery[activeImageIndex]?.caption || `${selectedProject.title} image ${activeImageIndex + 1}`}
                  />
                  {selectedGallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="project-modal-nav is-prev"
                        onClick={() => setActiveImageIndex((current) => (current - 1 + selectedGallery.length) % selectedGallery.length)}
                        aria-label="Previous image"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="project-modal-nav is-next"
                        onClick={() => setActiveImageIndex((current) => (current + 1) % selectedGallery.length)}
                        aria-label="Next image"
                      >
                        →
                      </button>
                    </>
                  )}
                </div>
                <div className="project-modal-gallery-bar">
                  <span className="project-modal-caption">{selectedGallery[activeImageIndex]?.caption || selectedProject.title}</span>
                  <span className="project-modal-counter">
                    {String(activeImageIndex + 1).padStart(2, "0")} / {String(selectedGallery.length).padStart(2, "0")}
                  </span>
                </div>
                {selectedGallery.length > 1 && (
                  <div className="project-modal-thumbs" role="tablist" aria-label={`${selectedProject.title} gallery`}>
                    {selectedGallery.map((image, index) => (
                      <button
                        key={image.src}
                        type="button"
                        role="tab"
                        aria-selected={index === activeImageIndex}
                        className={`project-modal-thumb ${index === activeImageIndex ? "is-active" : ""}`}
                        onClick={() => setActiveImageIndex(index)}
                        aria-label={`View image ${index + 1}: ${image.caption || selectedProject.title}`}
                      >
                        <img src={image.src} alt="" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : selectedProject.reels_gallery?.length > 0 ? (
              <div className="project-modal-reels-section">
                <div className="project-modal-reels-head">
                  <span>Short-Form Video Highlights</span>
                  <strong>{String(selectedProject.reels_gallery.length).padStart(2, "0")} REELS</strong>
                </div>
                <div className="project-modal-reels">
                  {selectedProject.reels_gallery.map((reel, index) => {
                    const card = (
                      <>
                        <div className="project-modal-reel-frame">
                          <img src={reel.src} alt={reel.caption || `${selectedProject.title} Reel ${index + 1}`} loading="lazy" />
                          <span className="project-modal-reel-index">{String(index + 1).padStart(2, "0")}</span>
                        </div>
                        {reel.caption && <span className="project-modal-reel-caption">{reel.caption}</span>}
                      </>
                    );
                    return reel.url ? (
                      <a key={reel.src} className="project-modal-reel" href={reel.url} target="_blank" rel="noreferrer" aria-label={`${reel.caption || "Watch Reel"} on Instagram`}>
                        {card}
                      </a>
                    ) : (
                      <figure key={reel.src} className="project-modal-reel">
                        {card}
                      </figure>
                    );
                  })}
                </div>
              </div>
            ) : !selectedProject.hide_modal_cover && (selectedProject.modal_cover_url || selectedProject.cover_url) ? (
              <img
                className={`project-modal-cover ${selectedProject.cover_fit === "contain" ? "is-contain" : ""}`}
                style={selectedProject.cover_bg ? { background: selectedProject.cover_bg } : undefined}
                src={selectedProject.modal_cover_url || selectedProject.cover_url}
                alt={`${selectedProject.title} project cover`}
              />
            ) : !selectedProject.hide_modal_cover ? (
              <div className={`project-modal-banner ${selectedProject.theme ? `case-${selectedProject.theme}` : ""}`}>
                <span>{selectedProject.graphic || selectedProject.title}</span>
                <i>{selectedProject.category}</i>
              </div>
            ) : null}
            {(selectedProject.summary || selectedProject.description) && (
              <p className="project-modal-summary">{selectedProject.summary || selectedProject.description}</p>
            )}
            {selectedProject.stats?.length > 0 && (
              <div className="project-modal-stats" aria-label="Key performance metrics">
                {selectedProject.stats.map((stat, index) => (
                  <div className="project-modal-stat" key={stat.platform}>
                    <span className="project-modal-stat-platform">{stat.platform}</span>
                    <AnimatedStatNumber value={stat.value} delay={index * 130} />
                    <span className="project-modal-stat-label">{stat.label}</span>
                    {stat.detail && (
                      <AnimatedStatNumber value={stat.detail} delay={index * 130 + 100} duration={1350} as="small" />
                    )}
                  </div>
                ))}
              </div>
            )}
            {selectedProject.case_study && (
              <div className="project-modal-case-study" aria-label="Marketing case study breakdown">
                {selectedProject.case_study.channels?.length > 0 && (
                  <div className="project-modal-channels" aria-label="Marketing channels">
                    <span>Channels</span>
                    <div>
                      {selectedProject.case_study.channels.map((channel) => (
                        <em key={channel}>{channel}</em>
                      ))}
                    </div>
                  </div>
                )}
                <div className="project-modal-case-grid">
                  {selectedProject.case_study.objective && (
                    <div className="project-modal-case-card">
                      <span>01 / Objective</span>
                      <p>{selectedProject.case_study.objective}</p>
                    </div>
                  )}
                  {selectedProject.case_study.strategy && (
                    <div className="project-modal-case-card">
                      <span>02 / Strategy &amp; Approach</span>
                      <p>{selectedProject.case_study.strategy}</p>
                    </div>
                  )}
                </div>
                {selectedProject.case_study.note && (
                  <p className="project-modal-case-note">{selectedProject.case_study.note}</p>
                )}
              </div>
            )}
            <dl className="project-modal-meta">
              {selectedProject.role && <div><dt>Role</dt><dd>{selectedProject.role}</dd></div>}
              {selectedProject.period && <div><dt>Period</dt><dd>{selectedProject.period}</dd></div>}
              {selectedProject.location && <div><dt>Location</dt><dd>{selectedProject.location}</dd></div>}
              {selectedProject.category && <div><dt>Scope</dt><dd>{selectedProject.category}</dd></div>}
            </dl>
            {selectedProject.deliverables?.length > 0 && (
              <div className="project-modal-section">
                <h4>Key Deliverables</h4>
                <ul>
                  {selectedProject.deliverables.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            )}
            {selectedProject.result && (
              <div className="project-modal-result">
                <span>Outcome</span>
                <strong>{selectedProject.result}</strong>
              </div>
            )}
            {selectedProject.links?.length > 0 && (
              <div className="project-modal-links-section">
                <h4>Platforms &amp; Links</h4>
                <div className="project-modal-links">
                  {selectedProject.links.map((link) => (
                    <a key={link.url} className="project-modal-link" href={link.url} target="_blank" rel="noreferrer">
                      <span>{link.label}</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )}
  </>;
}
