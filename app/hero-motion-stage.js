"use client";

import Link from "next/link";
import { getImageDimensions } from "./data";

export function HeroWallStage({ wallColumns, totalProjects, heroCopy, children }) {
  const motionPaused = false;

  return (
    <>
      <div className={`hero-stage ${motionPaused ? "is-motion-paused" : ""}`}>
        {children ?? heroCopy}
        <section className="hero-art" aria-label="Preview of Lucy’s selected work">
          <div className="hero-wall-topline">
            <div className="hero-wall-controls">
              <a href="#work">
                Explore all projects <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
          <div className="hero-wall" role="region" aria-label="Moving preview of selected projects">
            {wallColumns.map((column, columnIndex) => (
              <div className={`hero-wall-lane hero-wall-lane-${columnIndex + 1}`} key={`lane-${columnIndex}`}>
                <div className="hero-wall-track">
                  {[0, 1].map((copy) => (
                    <div
                      className="hero-wall-sequence"
                      aria-hidden={copy === 1 ? "true" : undefined}
                      key={`sequence-${copy}`}
                    >
                      {column.map((project, projectIndex) => {
                        const tileClassName = `hero-wall-tile hero-wall-tile-${((projectIndex + columnIndex) % 4) + 1} ${
                          project.cover_url ? "has-cover" : ""
                        } ${project.cover_fit === "contain" ? "is-contain" : ""} ${
                          project.wall_mask === "blue-bl" ? "has-blue-corner-mask" : ""
                        }`;
                        const tileStyle = project.cover_bg ? { background: project.cover_bg } : undefined;
                        const dims = project.cover_url ? getImageDimensions(project.cover_url) : null;
                        const lightDims = project.cover_url_light
                          ? getImageDimensions(project.cover_url_light, dims || { width: 1200, height: 1200 })
                          : null;
                        const isAboveFold = copy === 0 && projectIndex < 2;
                        const content = (
                          <>
                            {project.cover_url ? (
                              <>
                                <img
                                  className={project.cover_url_light ? "is-theme-dark-only" : undefined}
                                  style={project.cover_position ? { objectPosition: project.cover_position } : undefined}
                                  src={project.cover_url}
                                  alt=""
                                  width={dims.width}
                                  height={dims.height}
                                  loading={isAboveFold ? "eager" : "lazy"}
                                  fetchPriority={isAboveFold && columnIndex === 0 && projectIndex === 0 ? "high" : undefined}
                                />
                                {project.cover_url_light && (
                                  <img
                                    className="is-theme-light-only"
                                    style={project.cover_position ? { objectPosition: project.cover_position } : undefined}
                                    src={project.cover_url_light}
                                    alt=""
                                    width={lightDims.width}
                                    height={lightDims.height}
                                    loading={isAboveFold ? "eager" : "lazy"}
                                  />
                                )}
                              </>
                            ) : (
                              <span className="hero-wall-art">
                                <i>{project.client || project.discipline_label || project.category || "LUCY WANG"}</i>
                                <strong>{project.graphic || project.title}</strong>
                                <b>{project.n || String(projectIndex + 1).padStart(2, "0")}</b>
                              </span>
                            )}
                            <span className="hero-wall-title">{project.title}</span>
                          </>
                        );

                        const targetHref = project.href || "#work";
                        const isInternalRoute = targetHref.startsWith("/");
                        if (isInternalRoute) {
                          return (
                            <Link
                              className={tileClassName}
                              style={tileStyle}
                              key={`${copy}-${project.id || project.slug}`}
                              href={targetHref}
                              tabIndex={-1}
                              aria-label={copy ? undefined : `Explore ${project.title}`}
                            >
                              {content}
                            </Link>
                          );
                        }

                        return (
                          <a
                            className={tileClassName}
                            style={tileStyle}
                            key={`${copy}-${project.id || project.slug}`}
                            href={targetHref}
                            tabIndex={-1}
                            aria-label={copy ? undefined : `Explore ${project.title}`}
                          >
                            {content}
                          </a>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div
        className={`hero-role-strip ${motionPaused ? "is-motion-paused" : ""}`}
        role="region"
        aria-label="Professional expertise"
      >
        <span className="hero-role-label">Areas of expertise</span>
        <div className="hero-role-track">
          <span>
            Graphic Designer <i aria-hidden="true">✳</i> Content Creator <i aria-hidden="true">✳</i> Social Media Executive{" "}
            <i aria-hidden="true">✳</i> Digital Marketing <i aria-hidden="true">✳</i>
          </span>
          <span aria-hidden="true">
            Graphic Designer <i>✳</i> Content Creator <i>✳</i> Social Media Executive <i>✳</i> Digital Marketing <i>✳</i>
          </span>
        </div>
      </div>
    </>
  );
}
