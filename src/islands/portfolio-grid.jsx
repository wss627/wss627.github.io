import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  featuredBrandCollaborations,
  imageDimensions,
  portfolioCategories,
  youtubeFeaturedVideos,
} from "../../app/data.js";
import { pageHref } from "../lib/routes.js";
import ViewCounter from "./view-counter";
import IdleSweepGrid from "./idle-sweep-grid";

const integerFormatter = new Intl.NumberFormat("en-US");
const validCategorySlugs = new Set(["all", ...portfolioCategories.map((c) => c.slug)]);
// Local YouTube thumbnails are hqdefault files: 480x360, as in app/data.js.
const YOUTUBE_THUMB_DIMS = { width: 480, height: 360 };

// app/data.js getImageDimensions, with its check for remote YouTube thumbnail URLs
// replaced by a lookup of the local thumbnail URLs. Importing the original would ship the
// remote hostname in the client bundle.
function getImageDimensions(src, fallback = { width: 1200, height: 900 }, thumbUrls = null) {
  if (!src) return fallback;
  if (imageDimensions[src]) return imageDimensions[src];
  if (thumbUrls?.has(src)) return YOUTUBE_THUMB_DIMS;
  return fallback;
}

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
      const formatted =
        smoothDecimals > 0
          ? current.toFixed(smoothDecimals)
          : hasCommas
            ? integerFormatter.format(Math.round(current))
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
        { threshold: 0.2 }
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
  return (
    <Tag ref={elementRef} className="is-tabular-num">
      {display}
    </Tag>
  );
}

// youtubeThumbs: { [video id]: built URL of the local thumbnail }, made with thumbFor() in
// the .astro page.
const MOBILE_PREVIEW_COUNT = 4;

// Interactive cosmic stardust scratch-off veil over the "Have a project in mind?" CTA card.
// Twinkling dust softly obscures the message until the cursor/finger brushes it away like a
// scratch-off card, scattering glowing stardust sparks outward to echo the opening intro.
function CtaStardustVeil() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const maskCanvas = document.createElement("canvas");
    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) return undefined;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let particles = [];
    let embers = [];
    let visible = false;
    let rafId = 0;
    let lastPos = null;
    let lastInteractTime = 0;
    let totalBrushDist = 0;
    let clearLevel = 0;
    let veilGlobalAlpha = 1;
    let fullyRevealed = false;
    const gridCols = 14;
    const gridRows = 8;
    let scratchedCells = new Uint8Array(gridCols * gridRows);
    let scratchedCount = 0;

    const rand = (min, max) => min + Math.random() * (max - min);
    const isLightTheme = () => document.documentElement.dataset.theme === "light";

    const spawnParticle = () => {
      const isGlint = Math.random() > 0.88;
      const x = rand(0, w);
      const y = rand(0, h);
      return {
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        size: isGlint ? rand(1.05, 1.45) : rand(0.4, 0.95),
        phase: rand(0, Math.PI * 2),
        speed: rand(1.6, 4.2),
        // Gentle weightless orbital float echoing the intro cube & stardust field
        driftSpd: rand(0.45, 1.15),
        driftAmp: rand(3.5, 9.5),
        bright: isGlint || Math.random() > 0.68,
        alphaScale: 1,
        gone: false,
      };
    };

    const initScene = () => {
      const rect = host.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      maskCanvas.width = w;
      maskCanvas.height = h;
      maskCtx.globalCompositeOperation = "source-over";
      maskCtx.fillStyle = "#ffffff";
      maskCtx.fillRect(0, 0, w, h);

      scratchedCells = new Uint8Array(gridCols * gridRows);
      scratchedCount = 0;
      totalBrushDist = 0;
      clearLevel = 0;
      veilGlobalAlpha = 1;
      fullyRevealed = false;

      const count = w < 460 ? 520 : 980;
      particles = Array.from({ length: count }, spawnParticle);
      embers = [];
      host.style.setProperty("--cta-clear", "0");
    };

    initScene();

    const brushRadius = () => (w < 460 ? 58 : 84);

    const triggerFullReveal = () => {
      if (fullyRevealed) return;
      fullyRevealed = true;
      clearLevel = 1;
      host.style.setProperty("--cta-clear", "1");
      // Gently disperse remaining stars outward past the edges so nothing lingers
      const cx = w * 0.5;
      const cy = h * 0.5;
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (p.gone) continue;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.max(10, Math.hypot(dx, dy));
        const sp = rand(3.5, 9.5);
        p.vx += (dx / d) * sp + rand(-1.5, 1.5);
        p.vy += (dy / d) * sp + rand(-1.5, 1.5);
      }
    };

    const scratchAt = (x, y, moveDx = 0, moveDy = 0, stepScale = 1) => {
      lastInteractTime = performance.now();
      const r = brushRadius();
      const moveLen = Math.hypot(moveDx, moveDy);
      const speedFactor = Math.min(1, Math.max(0.18, moveLen / 22));

      // Gently and smoothly part the frosted veil (velvety feathered pass instead of instant hard punch)
      if (!fullyRevealed) {
        const eraseStrength = Math.min(0.42, (0.14 + speedFactor * 0.24) * stepScale);
        maskCtx.save();
        maskCtx.globalCompositeOperation = "destination-out";
        const grad = maskCtx.createRadialGradient(x, y, 0, x, y, r * 1.18);
        grad.addColorStop(0, `rgba(0,0,0,${eraseStrength.toFixed(3)})`);
        grad.addColorStop(0.52, `rgba(0,0,0,${(eraseStrength * 0.55).toFixed(3)})`);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        maskCtx.fillStyle = grad;
        maskCtx.beginPath();
        maskCtx.arc(x, y, r * 1.18, 0, Math.PI * 2);
        maskCtx.fill();
        maskCtx.restore();

        const minC = Math.max(0, Math.floor(((x - r * 0.65) / w) * gridCols));
        const maxC = Math.min(gridCols - 1, Math.floor(((x + r * 0.65) / w) * gridCols));
        const minR = Math.max(0, Math.floor(((y - r * 0.65) / h) * gridRows));
        const maxR = Math.min(gridRows - 1, Math.floor(((y + r * 0.65) / h) * gridRows));
        for (let rr = minR; rr <= maxR; rr += 1) {
          for (let cc = minC; cc <= maxC; cc += 1) {
            const idx = rr * gridCols + cc;
            if (!scratchedCells[idx]) {
              scratchedCells[idx] = 1;
              scratchedCount += 1;
            }
          }
        }
        const ratio = scratchedCount / (gridCols * gridRows);
        const targetClear = Math.min(1, ratio / 0.42);
        clearLevel += (targetClear - clearLevel) * 0.16;
        host.style.setProperty("--cta-clear", clearLevel.toFixed(3));
        // Multiple smooth swipes across the card permanently dissolve the veil
        if (ratio > 0.52 || totalBrushDist > Math.max(w, h) * 2.4) {
          triggerFullReveal();
        }
      }

      // Smoothly glide nearby stardust grains aside like weightless silk mist (no abrupt pop/bounce)
      const rSq = r * r * 1.55;
      const dirX = moveLen > 0.5 ? moveDx / moveLen : 0;
      const dirY = moveLen > 0.5 ? moveDy / moveLen : 0;
      const flowScale = speedFactor * stepScale;
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (p.gone) continue;
        const dx = p.x - x;
        const dy = p.y - y;
        const dSq = dx * dx + dy * dy;
        if (dSq < rSq) {
          const d = Math.max(10, Math.sqrt(dSq));
          const falloff = Math.pow(Math.max(0, 1 - d / (r * 1.25)), 1.6);
          if (falloff > 0) {
            const radialPush = (0.35 + falloff * 1.15) * flowScale * rand(0.85, 1.15);
            const glidePush = falloff * 1.15 * flowScale;
            p.vx += (dx / d) * radialPush + dirX * glidePush;
            p.vy += (dy / d) * radialPush + dirY * glidePush;
            const spd = Math.hypot(p.vx, p.vy);
            if (spd > 4.2) {
              const cap = 4.2 / spd;
              p.vx *= cap;
              p.vy *= cap;
            }
          }
        }
      }

      // Spawn a few delicate gliding stardust motes when sweeping smoothly
      if (moveLen > 2.5 && embers.length < 55 && Math.random() < 0.55) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(0.35, 1.1);
        embers.push({
          x: x + Math.cos(a) * rand(8, r * 0.55),
          y: y + Math.sin(a) * rand(8, r * 0.55),
          vx: Math.cos(a) * sp + dirX * 0.7,
          vy: Math.sin(a) * sp + dirY * 0.7,
          size: rand(0.45, 0.9),
          life: 1,
        });
      }
    };

    const handlePointerMove = (event) => {
      const rect = host.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (lastPos) {
        const dx = x - lastPos.x;
        const dy = y - lastPos.y;
        const dist = Math.hypot(dx, dy);
        totalBrushDist += dist;
        const steps = Math.max(1, Math.min(8, Math.ceil(dist / 16)));
        const stepScale = 1 / Math.sqrt(steps);
        for (let s = 1; s <= steps; s += 1) {
          scratchAt(lastPos.x + (dx * s) / steps, lastPos.y + (dy * s) / steps, dx, dy, stepScale);
        }
      } else {
        // Soft initial touch without popping
        scratchAt(x, y, 0, 0, 0.45);
      }
      lastPos = { x, y };
    };

    const handlePointerLeave = () => {
      lastPos = null;
    };

    const render = (now) => {
      if (!visible) {
        rafId = 0;
        return;
      }
      const t = now * 0.001;
      const light = isLightTheme();
      const isIdle = !fullyRevealed && lastInteractTime > 0 && now - lastInteractTime > 1600;

      // Idle self-healing: if the visitor stops brushing before full reveal, the mist gently heals back
      if (isIdle) {
        maskCtx.save();
        maskCtx.globalCompositeOperation = "source-over";
        maskCtx.fillStyle = "rgba(255, 255, 255, 0.018)";
        maskCtx.fillRect(0, 0, w, h);
        maskCtx.restore();

        if (clearLevel > 0) {
          clearLevel = Math.max(0, clearLevel - 0.008);
          host.style.setProperty("--cta-clear", clearLevel.toFixed(3));
          if (clearLevel === 0) {
            scratchedCells.fill(0);
            scratchedCount = 0;
            totalBrushDist *= 0.5;
          }
        }
      }

      if (fullyRevealed && veilGlobalAlpha > 0) {
        veilGlobalAlpha = Math.max(0, veilGlobalAlpha - 0.035);
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // 1. Draw the frosted cosmic mist veil masked by the brushed-open path
      if (veilGlobalAlpha > 0.005) {
        ctx.save();
        ctx.globalAlpha = veilGlobalAlpha;
        ctx.drawImage(maskCanvas, 0, 0, w, h);
        ctx.globalCompositeOperation = "source-in";
        const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
        if (light) {
          bgGrad.addColorStop(0, "rgba(245, 240, 232, 0.78)");
          bgGrad.addColorStop(1, "rgba(235, 227, 217, 0.88)");
        } else {
          bgGrad.addColorStop(0, "rgba(18, 25, 40, 0.72)");
          bgGrad.addColorStop(1, "rgba(9, 12, 20, 0.86)");
        }
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // 2. Draw floating, twinkling stardust sand — flings freely past edges & heals softly when idle
      let anyAlive = false;
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (p.gone) {
          // Gently replenish dismissed stars while idle-healing (before full reveal)
          if (isIdle && Math.random() < 0.012) {
            p.x = p.homeX;
            p.y = p.homeY;
            p.vx = 0;
            p.vy = 0;
            p.alphaScale = 0;
            p.gone = false;
          } else {
            continue;
          }
        }
        anyAlive = true;

        if (Math.abs(p.vx) > 0.01 || Math.abs(p.vy) > 0.01) {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= fullyRevealed ? 0.97 : 0.962;
          p.vy *= fullyRevealed ? 0.97 : 0.962;
        } else if (isIdle) {
          // Slowly drift displaced stars back toward their resting mist positions while healing
          p.x += (p.homeX - p.x) * 0.012;
          p.y += (p.homeY - p.y) * 0.012;
        }

        // Disperse freely beyond the card borders instead of getting stuck on the edges
        if (p.x < -16 || p.x > w + 16 || p.y < -16 || p.y > h + 16) {
          p.gone = true;
          continue;
        }

        if (fullyRevealed) {
          p.alphaScale = Math.max(0, p.alphaScale - 0.025);
          if (p.alphaScale <= 0.01) {
            p.gone = true;
            continue;
          }
        } else if (p.alphaScale < 1) {
          p.alphaScale = Math.min(1, p.alphaScale + 0.02);
        }

        const fx = p.x + Math.sin(t * p.driftSpd + p.phase) * p.driftAmp;
        const fy = p.y + Math.cos(t * p.driftSpd * 0.82 + p.phase * 1.3) * (p.driftAmp * 0.85);
        const speedBoost = Math.min(0.45, Math.hypot(p.vx, p.vy) * 0.08);
        const twinkle = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * p.speed + p.phase));
        const alpha = Math.min(1, (twinkle * (p.bright ? 0.92 : 0.62) + speedBoost) * p.alphaScale);
        if (alpha <= 0.01) continue;

        if (light) {
          ctx.fillStyle = p.bright
            ? `rgba(129, 36, 58, ${alpha.toFixed(3)})`
            : `rgba(163, 74, 94, ${(alpha * 0.78).toFixed(3)})`;
        } else {
          ctx.fillStyle = p.bright
            ? `rgba(234, 244, 255, ${alpha.toFixed(3)})`
            : `rgba(116, 170, 240, ${(alpha * 0.85).toFixed(3)})`;
        }
        ctx.beginPath();
        ctx.arc(fx, fy, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Draw active brush sparkle embers
      for (let i = embers.length - 1; i >= 0; i -= 1) {
        const e = embers[i];
        e.x += e.vx;
        e.y += e.vy;
        e.vx *= 0.955;
        e.vy *= 0.955;
        e.life -= 0.022;
        if (e.life <= 0) {
          embers.splice(i, 1);
          continue;
        }
        ctx.fillStyle = light
          ? `rgba(129, 36, 58, ${(e.life * 0.85).toFixed(3)})`
          : `rgba(238, 246, 255, ${(e.life * 0.95).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      if (!fullyRevealed || veilGlobalAlpha > 0.005 || anyAlive || embers.length > 0) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (!rafId && visible) rafId = requestAnimationFrame(render);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) startLoop();
      },
      { threshold: 0.05 }
    );
    observer.observe(host);

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => initScene()) : null;
    resizeObserver?.observe(host);

    host.addEventListener("pointermove", handlePointerMove, { passive: true });
    host.addEventListener("pointerdown", handlePointerMove, { passive: true });
    host.addEventListener("pointerleave", handlePointerLeave, { passive: true });

    return () => {
      visible = false;
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObserver?.disconnect();
      host.removeEventListener("pointermove", handlePointerMove);
      host.removeEventListener("pointerdown", handlePointerMove);
      host.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="cta-stardust-veil" aria-hidden="true" />;
}

export default function PortfolioGrid({ projects, collabViewCounts = {}, youtubeThumbs = {} }) {
  // The static HTML has no query string, so the first render always uses the defaults and
  // matches the server HTML. The effect below applies ?category= and ?project= after mount.
  const [activeCategory, setActiveCategory] = useState("all");
  // Mobile "All Projects": show the first 4 cards until the visitor taps the expand toggle
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [mobileAnimState, setMobileAnimState] = useState("idle"); // "idle" | "expanding" | "collapsing"
  const gridAnchorRef = useRef(null);
  const mobileExpandRef = useRef(null);
  const mobileAnimTimerRef = useRef(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const thumbUrls = useMemo(() => new Set(Object.values(youtubeThumbs)), [youtubeThumbs]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const sweepPaused = false;
  const [activeProductIndex, setActiveProductIndex] = useState(0);

  const modalRef = useRef(null);
  const closeButtonRef = useRef(null);
  const triggerRef = useRef(null);

  // Scroll-triggered staggered float-in reveal for Selected Works project cards (desktop & mobile)
  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const anchor = gridAnchorRef.current;
    const grid = anchor?.parentElement?.querySelector(".editorial-project-grid");
    if (!grid) return undefined;

    const cards = Array.from(grid.querySelectorAll(":scope > .editorial-project"));
    if (cards.length === 0) return undefined;

    const cols = window.innerWidth <= 850 ? 2 : 3;
    cards.forEach((card, index) => {
      if (card.dataset.reveal === "in") return;
      card.dataset.reveal = "wait";
      card.style.setProperty("--card-delay", `${(index % cols) * 85}ms`);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          el.dataset.reveal = "in";
          observer.unobserve(el);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    cards.forEach((card) => {
      if (card.dataset.reveal !== "in") observer.observe(card);
    });

    return () => observer.disconnect();
  }, [activeCategory, mobileExpanded]);

  const ecommerceProducts = selectedProject?.ecommerce_showcase?.products || [];
  const activeProduct = ecommerceProducts[activeProductIndex] || ecommerceProducts[0] || null;
  const selectedGallery = selectedProject?.gallery || [];
  const activeImages = activeProduct?.images || selectedGallery;

  const syncUrlParams = useCallback((nextCategory, nextProjectSlug, push = false) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextCategory && nextCategory !== "all") {
      url.searchParams.set("category", nextCategory);
    } else {
      url.searchParams.delete("category");
    }
    if (nextProjectSlug) {
      url.searchParams.set("project", nextProjectSlug);
    } else {
      url.searchParams.delete("project");
    }
    const method = push ? "pushState" : "replaceState";
    window.history[method](null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const handleSelectCategory = useCallback(
    (category) => {
      setActiveCategory(category);
      setMobileExpanded(false);
      syncUrlParams(category, selectedProject?.slug || null, false);
    },
    [selectedProject, syncUrlParams]
  );

  const handleOpenProject = useCallback(
    (project, triggerElement) => {
      triggerRef.current = triggerElement || document.activeElement;
      setSelectedProject(project);
      syncUrlParams(activeCategory, project.slug, true);
    },
    [activeCategory, syncUrlParams]
  );

  const handleCloseProject = useCallback(() => {
    setSelectedProject(null);
    syncUrlParams(activeCategory, null, false);
  }, [activeCategory, syncUrlParams]);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get("category");
      setActiveCategory(validCategorySlugs.has(cat) ? cat : "all");
      const slug = params.get("project");
      setSelectedProject(slug ? projects.find((item) => item.slug === slug && !item.cms && !item.url) || null : null);
    };
    // Initial state from the URL (the search params hook in the Next version). It does not change
    // the URL, the same as the Next version on first load.
    handlePopState();
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [projects]);

  useEffect(() => {
    setActiveImageIndex(0);
    setActiveProductIndex(0);
  }, [selectedProject]);

  useEffect(() => {
    if (!selectedProject) return undefined;
    const previousOverflow = document.body.style.overflow;
    const shell = document.querySelector(".page-shell");
    document.body.style.overflow = "hidden";
    shell?.setAttribute("inert", "");
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      shell?.removeAttribute("inert");
      if (triggerRef.current && typeof triggerRef.current.focus === "function") {
        triggerRef.current.focus();
      }
    };
  }, [selectedProject]);

  useEffect(() => {
    if (!selectedProject) return undefined;
    const galleryLength = activeImages.length || 0;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleCloseProject();
        return;
      }
      if (galleryLength > 1 && event.key === "ArrowRight") {
        setActiveImageIndex((current) => (current + 1) % galleryLength);
      }
      if (galleryLength > 1 && event.key === "ArrowLeft") {
        setActiveImageIndex((current) => (current - 1 + galleryLength) % galleryLength);
      }
      if (event.key === "Tab" && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedProject, activeImages.length, handleCloseProject]);

  const visibleProjects = useMemo(() => {
    if (activeCategory === "all") return projects;
    if (activeCategory === "youtube") {
      const cmsHighlights = projects.filter((project) => project.cms && project.categories?.includes(activeCategory)).slice(0, 4);
      const selectedProjects = cmsHighlights;
      const selectedUrls = new Set(selectedProjects.flatMap((project) => project.external_videos || []));
      const videoHighlights = youtubeFeaturedVideos
        .filter((video) => !selectedUrls.has(video.url || `https://www.youtube.com/watch?v=${video.id}`))
        .slice(0, Math.max(0, 4 - selectedProjects.length))
        .map((video) => {
          const url = video.url || `https://www.youtube.com/watch?v=${video.id}`;
          return {
            ...video,
            slug: `youtube-${video.id}`,
            url,
            cover_url: video.cover_url || youtubeThumbs[video.id],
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
        const pinnedOrder = ["donut-postcard", "gojess-website-visuals", "retail-product-and-campaign-design", "investor-website-redesign"];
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
        slug: reel.slug,
        client: reel.brand,
        view_count: collabViewCounts[reel.url] ?? reel.view_count ?? null,
        external_videos: [reel.url],
        external: true,
        categories: [activeCategory],
        media_ratio: "square",
      }));
    // Mobile (2-col grid) fills the 4th cell with one more collaboration from a different brand;
    // hidden on desktop where the 3-col row is already complete.
    const usedBrands = new Set([...cmsHighlights, ...reelHighlights].map((item) => String(item.client || item.brand || "").split("·")[0].trim()));
    const usedUrls = new Set([...cmsUrls, ...reelHighlights.map((item) => item.url)]);
    const mobileExtra = featuredBrandCollaborations.find(
      (reel) => !usedUrls.has(reel.url) && !usedBrands.has(String(reel.brand || "").split("·")[0].trim())
    );
    const extraHighlights = mobileExtra
      ? [{
          ...mobileExtra,
          client: mobileExtra.brand,
          view_count: collabViewCounts[mobileExtra.url] ?? mobileExtra.view_count ?? null,
          external_videos: [mobileExtra.url],
          external: true,
          categories: [activeCategory],
          media_ratio: "square",
          mobileOnly: true,
        }]
      : [];
    return [...cmsHighlights, ...reelHighlights, ...extraHighlights].map((project, index) => ({ ...project, n: String(index + 1).padStart(2, "0") }));
  }, [activeCategory, projects, collabViewCounts, youtubeThumbs]);

  const hasModalMeta = Boolean(
    selectedProject && (selectedProject.role || selectedProject.period || selectedProject.location || selectedProject.discipline_label)
  );
  const activeGalleryItem = activeImages[activeImageIndex] || activeImages[0];
  const activeStageDims = activeGalleryItem?.src ? getImageDimensions(activeGalleryItem.src) : { width: 1200, height: 900 };
  const modalCoverSrc = selectedProject?.modal_cover_url || selectedProject?.cover_url;
  const modalCoverDims = modalCoverSrc ? getImageDimensions(modalCoverSrc) : { width: 1200, height: 900 };

  return (
    <>
      <div className="portfolio-filter-bar" role="region" aria-label="Filter projects by discipline">
        <div className="portfolio-filters" role="group" aria-label="Project categories">
          <button
            type="button"
            className={activeCategory === "all" ? "is-active" : ""}
            aria-pressed={activeCategory === "all"}
            onClick={() => handleSelectCategory("all")}
          >
            All Projects
          </button>
          {portfolioCategories.map((category) => (
            <button
              key={category.slug}
              type="button"
              className={activeCategory === category.slug ? "is-active" : ""}
              aria-pressed={activeCategory === category.slug}
              onClick={() => handleSelectCategory(category.slug)}
            >
              {category.label}
            </button>
          ))}
        </div>
      </div>
      {activeCategory === "youtube" && (
        <a className="portfolio-category-link portfolio-view-all" href={pageHref("/youtube")}>
          Open the YouTube video page <span aria-hidden="true">→</span>
        </a>
      )}
      {activeCategory === "brand-collaborations" && (
        <a className="portfolio-category-link portfolio-view-all" href={pageHref("/brand-collaborations")}>
          View all brand collaborations <span aria-hidden="true">→</span>
        </a>
      )}
      <div ref={gridAnchorRef} className="portfolio-grid-anchor" aria-hidden="true" />
      <IdleSweepGrid
        className={`editorial-project-grid ${activeCategory === "brand-collaborations" ? "is-brand-collab-grid" : ""} ${activeCategory === "youtube" ? "is-youtube-grid" : ""}${activeCategory === "all" && !mobileExpanded && mobileAnimState === "idle" && visibleProjects.length > MOBILE_PREVIEW_COUNT ? " is-mobile-collapsed" : ""}${mobileAnimState !== "idle" ? ` is-mobile-animating is-mobile-${mobileAnimState}` : ""}`}
        itemSelector=".editorial-project"
        paused={Boolean(selectedProject) || sweepPaused}
        resetKey={activeCategory}
      >
        {visibleProjects.map((project, index) => {
          const displayNumber = String(index + 1).padStart(2, "0");
          const href = project.cms ? `/projects/${project.slug}` : project.url || null;
          const isExternal = Boolean(href && project.external);
          const video = project.video_files?.[0] || null;
          const mediaRatio = project.media_ratio || "landscape";
          const hasViewMetric = project.view_count !== undefined && project.view_count !== null;
          const mediaClassName = `editorial-project-media ${project.theme ? `case-${project.theme}` : ""}`;
          const coverDims = project.cover_url
            ? getImageDimensions(project.cover_url, { width: 1200, height: 1200 }, thumbUrls)
            : null;
          const lightCoverDims = project.cover_url_light
            ? getImageDimensions(project.cover_url_light, coverDims || { width: 1200, height: 1200 })
            : null;
          const mediaContent = (
            <>
              {project.cover_url && (
                <>
                  <img
                    className={`editorial-project-cover${project.cover_url_light ? " is-theme-dark-only" : ""}`}
                    style={project.cover_position ? { objectPosition: project.cover_position } : undefined}
                    src={project.cover_url}
                    alt={`${project.title} project cover`}
                    width={coverDims.width}
                    height={coverDims.height}
                    loading="lazy"
                  />
                  {project.cover_url_light && (
                    <img
                      className="editorial-project-cover is-theme-light-only"
                      style={project.cover_position ? { objectPosition: project.cover_position } : undefined}
                      src={project.cover_url_light}
                      alt={`${project.title} project cover`}
                      width={lightCoverDims.width}
                      height={lightCoverDims.height}
                      loading="lazy"
                    />
                  )}
                </>
              )}
              {!project.cover_url && video && (
                <video
                  className="editorial-project-cover"
                  src={video.url}
                  muted
                  playsInline
                  preload="metadata"
                  aria-hidden="true"
                  tabIndex={-1}
                />
              )}
              {!project.cover_url && !video && (
                <span className="editorial-artwork">
                  <span>{project.graphic}</span>
                  <i>{displayNumber}</i>
                </span>
              )}
              <span className="editorial-project-index">{displayNumber}</span>
              <span className="editorial-view">
                {isExternal ? (
                  <>
                    View project <span aria-hidden="true">↗</span>
                  </>
                ) : href ? (
                  <>
                    View project <span aria-hidden="true">→</span>
                  </>
                ) : (
                  "View project"
                )}
              </span>
            </>
          );
          return (
            <article
              className={`editorial-project ratio-${mediaRatio} ${hasViewMetric ? "has-view-metric" : ""}${project.mobileOnly ? " is-mobile-only" : ""}`}
              data-slug={project.slug}
              key={project.cms ? project.id : project.slug || project.url}
            >
              {isExternal ? (
                <a
                  className={mediaClassName}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`View ${project.title}`}
                >
                  {mediaContent}
                </a>
              ) : href ? (
                <a className={mediaClassName} href={pageHref(href)} aria-label={`View ${project.title}`}>
                  {mediaContent}
                </a>
              ) : (
                <button
                  type="button"
                  className={`${mediaClassName} is-modal-trigger`}
                  onClick={(event) => handleOpenProject(project, event.currentTarget)}
                  aria-label={`View details for ${project.title}`}
                >
                  {mediaContent}
                </button>
              )}
              <div className={`editorial-project-info ${hasViewMetric ? "has-view-metric" : ""}`}>
                <div className="editorial-project-meta">
                  <h3>{project.title}</h3>
                  {project.english_title && /[\u4e00-\u9fff]/.test(project.title || "") && (
                    <p className="project-english-title">{project.english_title}</p>
                  )}
                  <p>{[project.client, project.period].filter(Boolean).join(" / ")}</p>
                </div>
                <div className="editorial-project-aside">
                  <div className="project-category-tags">
                    {project.categories?.map((category) => (
                      <span key={category}>
                        {portfolioCategories.find((item) => item.slug === category)?.label || category}
                      </span>
                    ))}
                  </div>
                  {hasViewMetric && (
                    <div
                      className="project-view-metric"
                      role="group"
                      aria-label={`${integerFormatter.format(Number(project.view_count))} views`}
                    >
                      <ViewCounter
                        key={`${activeCategory}-${project.slug}`}
                        count={project.view_count}
                        className="project-view-count"
                        suffix=""
                        delay={index * 160}
                      />
                      <span className="project-view-label">VIEWS</span>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {/* "Have a project in mind?" CTA card appears only in the All Projects tab */}
        {visibleProjects.length > 0 && activeCategory === "all" && (() => {
          const desktopSpan = (3 - (visibleProjects.length % 3)) % 3;
          const mobileSpan = (2 - (visibleProjects.length % 2)) % 2;
          if (desktopSpan === 0 && mobileSpan === 0) return null;
          return (
            <article
              className={`editorial-project editorial-cta-card desktop-span-${desktopSpan} mobile-span-${mobileSpan}`}
              aria-label="More creative works coming soon"
            >
              <a className="editorial-cta-media" href="#contact" aria-label="More stories on the way — Continuing to build and share new creative work.">
                <span className="editorial-project-index" aria-hidden="true">+</span>
                <div className="editorial-cta-stage">
                  <span className="editorial-cta-kicker">
                    <span className="contact-pulse-dot" aria-hidden="true" />
                    Work in progress · Archive growing
                  </span>
                  <strong className="editorial-cta-headline">
                    More stories
                    <br />
                    <em>on the way.</em>
                  </strong>
                  <p className="editorial-cta-sub">Continuing to build, experiment &amp; share new design and creative work.</p>
                </div>
                <span className="editorial-view">
                  Stay in touch <span aria-hidden="true">→</span>
                </span>
                <CtaStardustVeil />
              </a>
              <div className="editorial-project-info">
                <div className="editorial-project-meta">
                  <h3>Ongoing Archive</h3>
                  <p>More Creative Works Coming Soon</p>
                </div>
                <div className="editorial-project-aside">
                  <div className="project-category-tags">
                    <span>Archive</span>
                  </div>
                </div>
              </div>
            </article>
          );
        })()}
        {visibleProjects.length === 0 && <p className="portfolio-empty">No published projects in this category yet.</p>}
      </IdleSweepGrid>
      {activeCategory === "all" && visibleProjects.length > MOBILE_PREVIEW_COUNT && (
        <div className="portfolio-mobile-expand" ref={mobileExpandRef}>
          <button
            type="button"
            className="portfolio-mobile-expand-btn"
            aria-expanded={mobileExpanded}
            onClick={() => {
              const grid = gridAnchorRef.current?.parentElement?.querySelector(".editorial-project-grid");
              if (mobileAnimTimerRef.current) {
                window.clearTimeout(mobileAnimTimerRef.current);
                mobileAnimTimerRef.current = null;
              }
              if (!grid || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                setMobileExpanded(!mobileExpanded);
                return;
              }
              if (mobileExpanded) {
                // Smoothly collapse upward so the About ("Ideas across borders.") section glides right into view
                const fullH = grid.offsetHeight;
                const cards = grid.querySelectorAll(".editorial-project");
                const fourthCard = cards[MOBILE_PREVIEW_COUNT - 1];
                const gridRect = grid.getBoundingClientRect();
                const collapsedH = fourthCard
                  ? Math.ceil(fourthCard.getBoundingClientRect().bottom - gridRect.top)
                  : Math.round(fullH * 0.35);

                grid.style.maxHeight = `${fullH}px`;
                setMobileAnimState("collapsing");
                const gridDocTop = window.scrollY + gridRect.top;
                const vh = window.innerHeight || 1;
                // Position smoothly so the collapsed button sits near upper-mid screen and About ("Ideas across borders.") is right below
                const targetTop = Math.max(0, gridDocTop + collapsedH - vh * 0.24);

                window.requestAnimationFrame(() => {
                  grid.style.maxHeight = `${collapsedH}px`;
                  window.scrollTo({ top: targetTop, behavior: "smooth" });
                });
                mobileAnimTimerRef.current = window.setTimeout(() => {
                  setMobileExpanded(false);
                  setMobileAnimState("idle");
                  grid.style.removeProperty("max-height");
                  mobileAnimTimerRef.current = null;
                }, 580);
              } else {
                // Smoothly expand downward from the 4-card preview height to full height
                const startH = grid.offsetHeight;
                grid.style.maxHeight = `${startH}px`;
                setMobileExpanded(true);
                setMobileAnimState("expanding");
                window.requestAnimationFrame(() => {
                  const endH = grid.scrollHeight;
                  grid.style.maxHeight = `${endH}px`;
                });
                mobileAnimTimerRef.current = window.setTimeout(() => {
                  setMobileAnimState("idle");
                  grid.style.removeProperty("max-height");
                  mobileAnimTimerRef.current = null;
                }, 580);
              }
            }}
          >
            <span>{mobileExpanded ? "Show less" : `Show all ${visibleProjects.length} projects`}</span>
            <span className="portfolio-mobile-expand-icon" aria-hidden="true" />
          </button>
        </div>
      )}
      {selectedProject &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="project-modal-backdrop" role="presentation" onClick={handleCloseProject}>
          <div
            ref={modalRef}
            className={`project-modal ${
              selectedGallery.length > 0 || selectedProject.reels_gallery?.length > 0 || activeProduct ? "has-gallery" : ""
            } ${activeProduct ? "has-ecommerce" : ""} ${selectedProject.modal_backdrop_url ? "has-ambient-backdrop" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            {selectedProject.modal_backdrop_url && (
              <div className="project-modal-ambient" aria-hidden="true">
                <img src={selectedProject.modal_backdrop_url} alt="" loading="lazy" />
              </div>
            )}
            <div className="project-modal-head">
              <span className="project-modal-kicker">
                {(() => {
                  const idx = visibleProjects.findIndex((item) => item.slug === selectedProject.slug);
                  return idx >= 0 ? String(idx + 1).padStart(2, "0") : selectedProject.n;
                })()}{" "}
                /{" "}
                {(selectedProject.categories || [])
                  .map((category) => portfolioCategories.find((item) => item.slug === category)?.label || category)
                  .join(" · ")}
              </span>
              <button
                ref={closeButtonRef}
                type="button"
                className="project-modal-close"
                onClick={handleCloseProject}
                aria-label="Close project details"
              >
                Close <span aria-hidden="true">×</span>
              </button>
            </div>
            <div className="project-modal-body">
              <h3 id="project-modal-title">{selectedProject.title}</h3>
              {selectedProject.client && <p className="project-modal-client">{selectedProject.client}</p>}
              {activeProduct ? (
                <section className="ecom-pdp" aria-label="US E-Commerce Storefront Listing Preview">
                  <div className="ecom-pdp-chrome">
                    <span className="ecom-pdp-crumb">
                      US RETAIL STOREFRONT / {selectedProject.ecommerce_showcase.brand}
                    </span>
                    <div className="ecom-pdp-platforms" aria-label="Retail marketplaces">
                      {(selectedProject.ecommerce_showcase.platforms || []).map((platform) => (
                        <span key={platform}>{platform}</span>
                      ))}
                    </div>
                  </div>
                  <div className="ecom-pdp-tabs" role="tablist" aria-label="Product SKU listings">
                    {ecommerceProducts.map((product, prodIndex) => (
                      <button
                        key={product.id}
                        type="button"
                        role="tab"
                        aria-selected={prodIndex === activeProductIndex}
                        className={`ecom-pdp-tab ${prodIndex === activeProductIndex ? "is-active" : ""}`}
                        onClick={() => {
                          setActiveProductIndex(prodIndex);
                          setActiveImageIndex(0);
                        }}
                      >
                        <span>{String(prodIndex + 1).padStart(2, "0")}</span>
                        <strong>{product.tab}</strong>
                        <em>{product.images.length}</em>
                      </button>
                    ))}
                  </div>
                  <div className="ecom-pdp-grid">
                    <div className="ecom-pdp-gallery">
                      <div className="ecom-pdp-rail" role="group" aria-label={`${activeProduct.tab} listing images`}>
                        {activeImages.map((image, idx) => {
                          const thumbDims = getImageDimensions(image.src, { width: 400, height: 400 });
                          return (
                            <button
                              key={image.src}
                              type="button"
                              aria-current={idx === activeImageIndex ? "true" : undefined}
                              className={`ecom-pdp-rail-thumb ${idx === activeImageIndex ? "is-active" : ""}`}
                              onClick={() => setActiveImageIndex(idx)}
                              onMouseEnter={() => setActiveImageIndex(idx)}
                              aria-label={`View ${image.shortLabel || image.caption}`}
                            >
                              <img src={image.src} alt="" width={thumbDims.width} height={thumbDims.height} loading="lazy" />
                            </button>
                          );
                        })}
                      </div>
                      <div className="ecom-pdp-stage-wrap">
                        <div className="ecom-pdp-stage">
                          {activeGalleryItem?.tag && <span className="ecom-pdp-tag">{activeGalleryItem.tag}</span>}
                          <img
                            className="ecom-pdp-stage-img"
                            src={activeGalleryItem?.src}
                            alt={activeGalleryItem?.caption || activeProduct.skuTitle}
                            width={activeStageDims.width}
                            height={activeStageDims.height}
                          />
                          {activeImages.length > 1 && (
                            <>
                              <button
                                type="button"
                                className="project-modal-nav is-prev"
                                onClick={() =>
                                  setActiveImageIndex((current) => (current - 1 + activeImages.length) % activeImages.length)
                                }
                                aria-label="Previous product image"
                              >
                                <span aria-hidden="true">←</span>
                              </button>
                              <button
                                type="button"
                                className="project-modal-nav is-next"
                                onClick={() => setActiveImageIndex((current) => (current + 1) % activeImages.length)}
                                aria-label="Next product image"
                              >
                                <span aria-hidden="true">→</span>
                              </button>
                            </>
                          )}
                        </div>
                        <div className="ecom-pdp-caption-bar">
                          <span className="project-modal-caption">{activeGalleryItem?.caption || activeProduct.skuTitle}</span>
                          <span className="project-modal-counter">
                            {String(activeImageIndex + 1).padStart(2, "0")} / {String(activeImages.length).padStart(2, "0")}
                          </span>
                        </div>
                      </div>
                    </div>
                    <aside className="ecom-pdp-buybox" aria-label="Listing details">
                      <span className="ecom-pdp-brand">{activeProduct.badge}</span>
                      <h4>{activeProduct.skuTitle}</h4>
                      <p className="ecom-pdp-sub">{activeProduct.subtitle}</p>
                      <ul className="ecom-pdp-highlights">
                        {activeProduct.highlights.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                      <div className="ecom-pdp-stack">
                        <span className="ecom-pdp-stack-label">Listing Image Stack</span>
                        <div className="ecom-pdp-stack-pills">
                          {activeImages.map((img, idx) => (
                            <button
                              key={img.src}
                              type="button"
                              className={idx === activeImageIndex ? "is-active" : ""}
                              onClick={() => setActiveImageIndex(idx)}
                            >
                              {img.shortLabel || String(idx + 1).padStart(2, "0")}
                            </button>
                          ))}
                        </div>
                      </div>
                    </aside>
                  </div>
                </section>
              ) : selectedGallery.length > 0 ? (
                <div className="project-modal-gallery">
                  <div
                    className={`project-modal-stage ${
                      activeGalleryItem?.src === "/projects/social-media/ietaiwan-podcast-logo.png" ? "has-ie-logo" : ""
                    }`}
                  >
                    {activeGalleryItem?.src === "/projects/social-media/ietaiwan-podcast-logo.png" ? (
                      <span className="ie-logo-stage is-modal-ie-logo">
                        <img
                          src={activeGalleryItem.src}
                          alt={activeGalleryItem.caption || `${selectedProject.title} animated logo`}
                          width={activeStageDims.width}
                          height={activeStageDims.height}
                        />
                        <span className="ie-eq-mask is-left" aria-hidden="true" />
                        <span className="ie-eq-mask is-right" aria-hidden="true" />
                        <span className="ie-eq-bar ie-eq-bar-1" aria-hidden="true" />
                        <span className="ie-eq-bar ie-eq-bar-2" aria-hidden="true" />
                        <span className="ie-eq-bar ie-eq-bar-3" aria-hidden="true" />
                        <span className="ie-eq-bar ie-eq-bar-4" aria-hidden="true" />
                        <span className="ie-eq-bar ie-eq-bar-5" aria-hidden="true" />
                        <span className="ie-eq-bar ie-eq-bar-6" aria-hidden="true" />
                        <span className="ie-eq-bar ie-eq-bar-7" aria-hidden="true" />
                      </span>
                    ) : (
                      <img
                        className="project-modal-stage-img"
                        src={activeGalleryItem?.src}
                        alt={activeGalleryItem?.caption || `${selectedProject.title} image ${activeImageIndex + 1}`}
                        width={activeStageDims.width}
                        height={activeStageDims.height}
                      />
                    )}
                    {selectedGallery.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="project-modal-nav is-prev"
                          onClick={() =>
                            setActiveImageIndex((current) => (current - 1 + selectedGallery.length) % selectedGallery.length)
                          }
                          aria-label="Previous image"
                        >
                          <span aria-hidden="true">←</span>
                        </button>
                        <button
                          type="button"
                          className="project-modal-nav is-next"
                          onClick={() => setActiveImageIndex((current) => (current + 1) % selectedGallery.length)}
                          aria-label="Next image"
                        >
                          <span aria-hidden="true">→</span>
                        </button>
                      </>
                    )}
                  </div>
                  <div className="project-modal-gallery-bar" aria-live="polite" aria-atomic="true">
                    <span className="project-modal-caption">
                      {activeGalleryItem?.caption || selectedProject.title}
                    </span>
                    <span className="project-modal-counter">
                      {String(activeImageIndex + 1).padStart(2, "0")} / {String(selectedGallery.length).padStart(2, "0")}
                    </span>
                  </div>
                  {selectedGallery.length > 1 && (
                    <div className="project-modal-thumbs" role="group" aria-label={`${selectedProject.title} gallery`}>
                      {selectedGallery.map((image, index) => {
                        const thumbDims = getImageDimensions(image.src, { width: 400, height: 300 });
                        return (
                          <button
                            key={image.src}
                            type="button"
                            aria-current={index === activeImageIndex ? "true" : undefined}
                            className={`project-modal-thumb ${index === activeImageIndex ? "is-active" : ""}`}
                            onClick={() => setActiveImageIndex(index)}
                            aria-label={`View image ${index + 1}: ${image.caption || selectedProject.title}`}
                          >
                            <img src={image.src} alt="" width={thumbDims.width} height={thumbDims.height} loading="lazy" />
                          </button>
                        );
                      })}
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
                      const reelDims = getImageDimensions(reel.src, { width: 540, height: 960 });
                      const card = (
                        <>
                          <div className="project-modal-reel-frame">
                            <img
                              src={reel.src}
                              alt={reel.caption || `${selectedProject.title} Reel ${index + 1}`}
                              width={reelDims.width}
                              height={reelDims.height}
                              loading="lazy"
                            />
                            <span className="project-modal-reel-index">{String(index + 1).padStart(2, "0")}</span>
                          </div>
                          {reel.caption && <span className="project-modal-reel-caption">{reel.caption}</span>}
                        </>
                      );
                      return reel.url ? (
                        <a
                          key={reel.src}
                          className="project-modal-reel"
                          href={reel.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${reel.caption || "Watch Reel"} on Instagram`}
                        >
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
              ) : !selectedProject.hide_modal_cover && modalCoverSrc ? (
                <img
                  className={`project-modal-cover ${selectedProject.cover_fit === "contain" ? "is-contain" : ""}`}
                  style={selectedProject.cover_bg ? { background: selectedProject.cover_bg } : undefined}
                  src={modalCoverSrc}
                  alt={`${selectedProject.title} project cover`}
                  width={modalCoverDims.width}
                  height={modalCoverDims.height}
                />
              ) : !selectedProject.hide_modal_cover ? (
                <div className={`project-modal-banner ${selectedProject.theme ? `case-${selectedProject.theme}` : ""}`}>
                  <span>{selectedProject.graphic || selectedProject.title}</span>
                  <i>{selectedProject.discipline_label}</i>
                </div>
              ) : null}
              {(selectedProject.summary || selectedProject.description) && (
                <p className="project-modal-summary">{selectedProject.summary || selectedProject.description}</p>
              )}
              {selectedProject.stats?.length > 0 && (
                <section className="project-modal-stats" aria-label="Key performance metrics">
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
                </section>
              )}
              {selectedProject.case_study && (
                <section className="project-modal-case-study" aria-label="Marketing case study breakdown">
                  {selectedProject.case_study.channels?.length > 0 && (
                    <div className="project-modal-channels" role="group" aria-label="Marketing channels">
                      <span>Channels</span>
                      <div>
                        {selectedProject.case_study.channels.map((channel) => (
                          <em key={channel}>{channel}</em>
                        ))}
                      </div>
                    </div>
                  )}
                  {selectedProject.tools?.length > 0 && (
                    <div className="project-modal-channels" role="group" aria-label="Tools and skills">
                      <span>Tools &amp; Skills</span>
                      <div>
                        {selectedProject.tools.map((tool) => (
                          <em key={tool}>{tool}</em>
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
                </section>
              )}
              {hasModalMeta && (
                <dl className="project-modal-meta">
                  {selectedProject.role && (
                    <div>
                      <dt>Role</dt>
                      <dd>{selectedProject.role}</dd>
                    </div>
                  )}
                  {selectedProject.period && (
                    <div>
                      <dt>Period</dt>
                      <dd>{selectedProject.period}</dd>
                    </div>
                  )}
                  {selectedProject.location && (
                    <div>
                      <dt>Location</dt>
                      <dd>{selectedProject.location}</dd>
                    </div>
                  )}
                  {selectedProject.discipline_label && (
                    <div>
                      <dt>Scope</dt>
                      <dd>{selectedProject.discipline_label}</dd>
                    </div>
                  )}
                </dl>
              )}
              {selectedProject.deliverables?.length > 0 && (
                <div className="project-modal-section">
                  <h4>Key Deliverables</h4>
                  <ul>
                    {selectedProject.deliverables.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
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
                    {selectedProject.links.map((link) => {
                      const isInternal = typeof link.url === "string" && link.url.startsWith("/");
                      return isInternal ? (
                        <a
                          key={link.url}
                          className="project-modal-link"
                          href={pageHref(link.url)}
                          onClick={() => setSelectedProject(null)}
                        >
                          <span>{link.label}</span>
                          <span aria-hidden="true">→</span>
                        </a>
                      ) : (
                        <a key={link.url} className="project-modal-link" href={link.url} target="_blank" rel="noreferrer">
                          <span>{link.label}</span>
                          <span aria-hidden="true">↗</span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
