import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { mountIntroScene } from './cube-scene';
import './portfolio-intro.css';

gsap.registerPlugin(ScrollTrigger);

const SESSION_KEY = 'lucy-intro-seen';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function getStageMeta(progress) {
  if (progress < 0.15) return { index: '01', name: 'Smoked Quartz Cube' };
  if (progress < 0.34) return { index: '02', name: 'Cube Dissolution' };
  if (progress < 0.48) return { index: '03', name: 'Photography & Video' };
  if (progress < 0.62) return { index: '04', name: 'Design & Travel' };
  if (progress < 0.84) return { index: '05', name: 'Stardust Field' };
  return { index: '06', name: 'Portfolio Reveal' };
}

/**
 * Scroll-driven 3D Organic Rounded Glass Cube -> Hinged Opening -> 12 Translucent 3D Icons
 * -> Surface-Originating Particle Field -> Continuous Transition into the REAL Homepage.
 *
 * - `mode="homepage"`: Plays once per browser tab session (sessionStorage), replays when
 *   the window/tab is closed and reopened, skips automatically on deep links (?project= / #hash),
 *   and dissolves directly into the live existing homepage underneath.
 * - `mode="demo"`: Always active for standalone inspection on /intro-demo/.
 */
export default function PortfolioIntroOverlay({ mode = 'homepage', homeHref = '/' }) {
  const isHomepage = mode === 'homepage';
  const rootRef = useRef(null);
  const trackRef = useRef(null);
  const canvasRef = useRef(null);
  const triggerRef = useRef(null);

  const [enabled, setEnabled] = useState(true);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hoveredIcon, setHoveredIcon] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const pendingScrollYRef = useRef(null);
  const holdHeroRef = useRef(false);
  const completedRef = useRef(false);

  // Tell the Base.astro bootstrap that the island is running. Without this mark, its
  // fallback timer (6 s after load) assumes the island never loaded and skips the intro.
  useEffect(() => {
    if (isHomepage) document.documentElement.dataset.introStarted = '1';
  }, [isHomepage]);

  // Play the intro once per browser tab session: reloading the same tab lands straight on the
  // homepage; a new tab/window (fresh sessionStorage) plays it again. The decision is made
  // pre-paint by the Base.astro bootstrap (html[data-intro]) so reloads never flash the intro.
  // Also skipped on explicit ?intro=0, deep links like ?project=/#section, or prefers-reduced-motion.
  useEffect(() => {
    if (!isHomepage) {
      setEnabled(true);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const forceHide = params.get('intro') === '0';
    // The pre-paint bootstrap (Base.astro) already decided: returning from a subpage or via
    // browser Back always skips, even when the URL carries ?intro=1.
    const bootstrapSkip = document.documentElement.dataset.intro === 'skip';
    const forceShow = params.has('p') || (params.get('intro') === '1' && !bootstrapSkip);
    const hasDeepLink = params.has('project') || Boolean(window.location.hash && window.location.hash !== '#home');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReducedMotion(prefersReduced);

    if (forceShow) {
      setEnabled(true);
      return;
    }

    let seenThisSession = document.documentElement.dataset.intro === 'skip';
    try {
      seenThisSession = seenThisSession || window.sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      // ignore storage errors
    }

    if (forceHide || hasDeepLink || prefersReduced || seenThisSession) {
      setEnabled(false);
      return;
    }

    // Ensure fresh entry / reload always begins at the very top of the intro
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    setEnabled(true);
  }, [isHomepage]);

  // Synchronously land at top ("Hi, I'm Lucy" hero) when intro finishes.
  // Briefly lock overflow (`data-intro="settling"`) instead of fighting scroll events frame by
  // frame, which cleanly cancels iOS Safari touch momentum with zero vibration/jitter.
  useLayoutEffect(() => {
    if (!enabled && pendingScrollYRef.current !== null) {
      const targetY = pendingScrollYRef.current;
      pendingScrollYRef.current = null;
      holdHeroRef.current = false;

      const root = document.documentElement;
      // Keep page-shell at full opacity=1 BEFORE scrollTo & state switch so removing
      // --intro-page-reveal while data-intro="play" can NEVER cause a 1-frame black flash!
      root.style.setProperty('--intro-page-reveal', '1');
      root.style.setProperty('--intro-page-rise', '1');
      delete root.dataset.headerHidden;

      // Switch to 'done' first (page-shell back in normal flow), then land at y=0 with
      // smooth scrolling disabled so the global `scroll-behavior: smooth` can't animate it.
      root.style.scrollBehavior = 'auto';
      if (root.dataset.intro === 'play') {
        root.dataset.intro = 'done';
      }
      // If the visitor is still wheel/trackpad scrolling, Chrome has a scroll animation in flight
      // toward the end of the (now removed) intro track (~5600px) and would RETARGET it to 0 —
      // a visible glide from the page bottom up to the hero. A one-frame overflow:hidden with a
      // forced layout cancels that animation so the jump to the hero is truly instant.
      root.style.overflow = 'hidden';
      void root.offsetHeight;
      window.scrollTo(0, targetY);
      root.style.removeProperty('overflow');
      window.requestAnimationFrame(() => {
        if (Math.abs(window.scrollY - targetY) > window.innerHeight) {
          window.scrollTo(0, targetY);
        }
        root.style.removeProperty('scroll-behavior');
      });
      root.style.removeProperty('--intro-page-reveal');
      root.style.removeProperty('--intro-page-rise');
      root.style.removeProperty('--intro-backdrop-opacity');
      root.style.removeProperty('--intro-stage-opacity');
      // Intro is over: hand scroll memory back to the browser so returning to the homepage via
      // a subpage's Back button restores the visitor's previous scroll position.
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'auto';
      }

      // No delayed "snap back to y=0": browsers ignore preventDefault() on wheel/touch events in
      // the middle of a momentum gesture, so the page kept drifting ~18px and the old 220ms
      // re-snap yanked it back — that was the visible shake. Land once, then let any remaining
      // momentum glide naturally into the homepage.
    }
    return undefined;
  }, [enabled, isHomepage]);

  const dismissIntroIntoHomepage = (holdHero = true) => {
    if (!isHomepage || completedRef.current) return;
    completedRef.current = true;
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    // Always land cleanly on the "Hi, I'm Lucy" hero (y = 0)
    holdHeroRef.current = holdHero;
    pendingScrollYRef.current = 0;
    setEnabled(false);
  };

  useEffect(() => {
    if (!enabled) return undefined;
    if (isHomepage && document.documentElement.dataset.intro === 'skip') return undefined;

    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const currentMobile = mobileQuery.matches;
    const currentReduced = motionQuery.matches;
    setReducedMotion(currentReduced);

    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!canvas || !track) return undefined;

    const params = new URLSearchParams(window.location.search);
    const presetParam = params.get('p');
    let lockPreset = presetParam !== null && !Number.isNaN(Number(presetParam));
    let latestScrollP = lockPreset ? clamp(Number(presetParam), 0, 1) : 0;
    let oneWayLatched = false;
    let lastReactP = -1;

    let controller;
    const sceneOptions = {
      isMobile: currentMobile,
      reducedMotion: currentReduced,
      onHoverIcon: (info) => setHoveredIcon(info),
      onFirstFrame: () => {
        // Reveal the 3D glass cube smoothly AFTER PMREM + shaders are compiled so it never pops in
        window.requestAnimationFrame(() => setSceneReady(true));
      },
      // Solution B: HUD, curtain fade, and completion lock follow actual rendered visual progress!
      onVisualProgress: (visualP) => {
        // Drive homepage soft fade-in + gentle upward glide + stardust cross-dissolve at 60fps
        // via CSS vars so every layer stays locked in sync with zero React re-render lag.
        if (isHomepage) {
          const revealOp = smoothstep(0.84, 0.985, visualP);
          const riseRaw = smoothstep(0.83, 0.985, visualP);
          const revealRise = 1 - Math.pow(1 - riseRaw, 1.85);
          const backdropOp = 1 - smoothstep(0.82, 0.95, visualP);
          const stageOp = 1 - smoothstep(0.88, 0.985, visualP);
          const rootStyle = document.documentElement.style;
          rootStyle.setProperty('--intro-page-reveal', revealOp.toFixed(4));
          rootStyle.setProperty('--intro-page-rise', revealRise.toFixed(4));
          rootStyle.setProperty('--intro-backdrop-opacity', backdropOp.toFixed(4));
          rootStyle.setProperty('--intro-stage-opacity', stageOp.toFixed(4));
        }
        // Throttle React HUD state updates on mobile so reconciliation never competes with WebGL
        if (Math.abs(visualP - lastReactP) > (currentMobile ? 0.012 : 0.004) || visualP >= 0.98) {
          lastReactP = visualP;
          setProgress(visualP);
        }
        // Once the homepage begins gliding up into view (visualP >= 0.86), latch one-way forward
        // so scrolling up can never rewind back into the intro.
        if (isHomepage && !lockPreset && visualP >= 0.86) {
          oneWayLatched = true;
        }
        // Only unmount AFTER stageOp and pageReveal have both settled (0.985)
        // so unmounting the overlay changes zero visible pixels on screen!
        // Stop the WebGL loop first, then unmount on the next frame so GPU work and the
        // page-shell layout switch never land in the same frame (the visible hitch).
        if (isHomepage && !lockPreset && visualP >= 0.99 && !completedRef.current) {
          controller.stop();
          window.requestAnimationFrame(() => dismissIntroIntoHomepage(true));
        }
      },
    };

    // mountIntroScene throws when WebGL is unavailable (no GPU, blocked by the browser, lost
    // context). The page under the overlay stays hidden while data-intro is "play", so end the
    // intro the normal way and show the homepage instead.
    try {
      controller = mountIntroScene(canvas, sceneOptions);
    } catch (error) {
      console.warn('Intro scene could not start; showing the homepage without it.', error);
      dismissIntroIntoHomepage(false);
      return undefined;
    }

    const scrubState = { p: latestScrollP };
    if (lockPreset) {
      controller.setProgress(scrubState.p, true);
      setProgress(scrubState.p);
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: track,
          start: 'top top',
          end: 'bottom bottom',
          // Mobile feeds scroll 1:1 into cube-scene's own velvet inertia (avoids double-smoothing lag)
          scrub: currentReduced || currentMobile ? true : 1.15,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (lockPreset) return;
            const maxDocScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const rawP = clamp(window.scrollY / maxDocScroll, 0, 1);
            // On iOS/Android mobile, collapsing toolbars can leave ScrollTrigger's cached end
            // above the physical scroll bottom; blend in rawP so mobile always completes cleanly.
            let p = clamp(rawP > 0.78 ? Math.max(self.progress, rawP) : self.progress, 0, 1);
            // Stretch the late stages: the first 40% of the (longer) track covers the cube +
            // icon stages at their original pace, and the remaining 60% covers icons/stardust ->
            // homepage (~2x more scroll than originally) so the hand-off never feels rushed.
            p = p <= 0.4 ? p * (0.6 / 0.4) : 0.6 + (p - 0.4) * (0.4 / 0.6);
            // Once the homepage starts rising in, only ever move forward (no rewinding into the
            // intro) — but follow the visitor's scroll instead of auto-jumping to the end.
            if (isHomepage && p >= 0.88) oneWayLatched = true;
            if (oneWayLatched) p = Math.max(latestScrollP, p);
            latestScrollP = p;
            controller.setProgress(p);
          },
        },
      });
      tl.to(scrubState, { p: 1, ease: 'none', duration: 1 });
      triggerRef.current = tl.scrollTrigger;
    }, rootRef);

    const unlockOnUserScroll = () => {
      lockPreset = false;
    };

    const handlePointerMove = (event) => {
      if (currentMobile || currentReduced) return;
      const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      controller.setPointer(nx, ny);
    };

    window.addEventListener('wheel', unlockOnUserScroll, { passive: true });
    window.addEventListener('touchstart', unlockOnUserScroll, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener('wheel', unlockOnUserScroll);
      window.removeEventListener('touchstart', unlockOnUserScroll);
      window.removeEventListener('pointermove', handlePointerMove);
      ctx.revert();
      triggerRef.current = null;
      // Stop the WebGL render loop immediately, and defer GPU buffer/context teardown
      // until after the homepage handoff settles so mobile Safari/Chrome never stalls.
      controller.stop();
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => controller.dispose(), { timeout: 1200 });
      } else {
        window.setTimeout(() => controller.dispose(), 850);
      }
    };
  }, [enabled, isHomepage]);

  // Homepage: keep the live page hidden underneath while the intro plays (so it can never peek
  // out at the bottom on mobile toolbars), then fade + rise it in alongside the stardust glide.
  const pageReveal = smoothstep(0.84, 0.985, progress);
  useEffect(() => {
    if (!isHomepage) return;
    const root = document.documentElement;
    if (!enabled) {
      if (root.dataset.intro === 'play') root.dataset.intro = 'done';
      root.style.removeProperty('--intro-page-reveal');
      root.style.removeProperty('--intro-page-rise');
      root.style.removeProperty('--intro-backdrop-opacity');
      root.style.removeProperty('--intro-stage-opacity');
      return;
    }
  }, [enabled, isHomepage]);

  if (!enabled) return null;

  const scrollToProgress = (targetP) => {
    const st = triggerRef.current;
    const clamped = clamp(targetP, 0, 1);
    if (st) {
      const targetY = st.start + (st.end - st.start) * clamped;
      window.scrollTo({
        top: targetY,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
      return;
    }
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: track.offsetTop + maxScroll * clamped,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleSkip = () => {
    if (isHomepage) {
      dismissIntroIntoHomepage(false);
      return;
    }
    scrollToProgress(1);
  };

  const handleReplay = () => {
    scrollToProgress(0);
  };

  // Longer unhurried cosmic stardust glide before unveiling the real homepage (80% -> 94.5%)
  const stage1Opacity = 1 - smoothstep(0.11, 0.18, progress);
  const backdropOpacity = isHomepage ? 1 - smoothstep(0.82, 0.95, progress) : 1;
  const stageOpacity = isHomepage ? 1 - smoothstep(0.88, 0.985, progress) : 1;
  const demoRevealOpacity = isHomepage ? 0 : smoothstep(0.93, 0.988, progress);
  const demoRevealTranslate = (1 - demoRevealOpacity) * 20;
  const stageMeta = getStageMeta(progress);
  const pct = Math.round(progress * 100);
  const overlayInteractive = stageOpacity > 0.08 && progress < 0.97;

  return (
    <div
      className={`intro-demo-root ${isHomepage ? 'is-homepage-overlay' : ''}`}
      ref={rootRef}
    >
      {/* Top bar HUD (Skip Intro) */}
      <header
        className="intro-topbar"
        style={{
          opacity: isHomepage ? Math.min(stageOpacity, 1 - smoothstep(0.78, 0.84, progress)) : 1,
          visibility: isHomepage && Math.min(stageOpacity, 1 - smoothstep(0.78, 0.84, progress)) < 0.02 ? 'hidden' : 'visible',
        }}
      >
        <a
          className="intro-brand-mark"
          href={isHomepage ? '#home' : homeHref}
          onClick={isHomepage ? (e) => { e.preventDefault(); handleSkip(); } : undefined}
          aria-label="LUCY PORTFOLIO"
        >
          <span>LUCY PORTFOLIO®</span>
          {!isHomepage && <span className="intro-demo-pill">Intro Preview</span>}
        </a>
        {progress < 0.96 ? (
          <button type="button" className="intro-skip-btn" onClick={handleSkip}>
            Skip Intro <span aria-hidden="true">→</span>
          </button>
        ) : !isHomepage ? (
          <button type="button" className="intro-skip-btn" onClick={handleReplay}>
            Replay <span aria-hidden="true">↺</span>
          </button>
        ) : null}
      </header>

      {/* Native scroll track driving the continuous 0-100% animation */}
      <div className="intro-scroll-track" ref={trackRef}>
        <div
          className={isHomepage ? 'intro-stage is-fixed-stage' : 'intro-stage'}
          style={{
            opacity: isHomepage ? 'var(--intro-stage-opacity, 1)' : stageOpacity,
            pointerEvents: overlayInteractive ? 'auto' : 'none',
            visibility: stageOpacity < 0.01 ? 'hidden' : 'visible',
          }}
        >
          {/* Pure dark navy-black cinematic studio backdrop (fades out at 72-92% on homepage to unveil live site) */}
          <div
            className="intro-ambient-backdrop"
            style={{ opacity: isHomepage ? 'var(--intro-backdrop-opacity, 1)' : backdropOpacity }}
            aria-hidden="true"
          />

          <canvas
            ref={canvasRef}
            className={`intro-canvas${sceneReady ? ' is-ready' : ''}`}
            aria-label="Interactive 3D organic rounded glass cube and particle transformation"
          />

          {/* Stage 1 (0–18%): Minimal bottom Scroll Cue */}
          <div
            className="intro-stage1-hud"
            style={{ opacity: stage1Opacity, visibility: stage1Opacity < 0.01 ? 'hidden' : 'visible' }}
          >
            <div className="intro-scroll-cue">
              <span className="intro-scroll-cue-label">Scroll to unfold</span>
              <svg
                className="intro-scroll-chevron"
                viewBox="0 0 24 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 3L12 11L20 3" />
              </svg>
            </div>
          </div>

          {/* Floating tooltip when hovering a 3D translucent glass icon */}
          {hoveredIcon && overlayInteractive && (
            <div
              className="intro-3d-tooltip"
              style={{
                left: `${hoveredIcon.x}px`,
                top: `${hoveredIcon.y}px`,
              }}
              role="tooltip"
            >
              {hoveredIcon.spec.label}
            </div>
          )}

          {/* Standalone Demo-only end screen (homepage mode reveals the REAL live homepage instead!) */}
          {!isHomepage && (
            <section
              className="intro-landing-reveal"
              aria-hidden={demoRevealOpacity < 0.1}
              style={{
                opacity: demoRevealOpacity,
                transform: `translate3d(0, ${demoRevealTranslate.toFixed(1)}px, 0)`,
                pointerEvents: demoRevealOpacity > 0.65 ? 'auto' : 'none',
              }}
            >
              <h1 className="intro-landing-title">
                LUCY WANG<span>.</span>
              </h1>
              <p className="intro-landing-role">Multidisciplinary Creative</p>
              <p className="intro-landing-sub">
                Designing visuals. Creating content. Capturing stories.
              </p>
              <div className="intro-landing-actions">
                <a className="intro-cta-primary" href={homeHref}>
                  Enter Real Portfolio <span aria-hidden="true">→</span>
                </a>
                <button type="button" className="intro-cta-secondary" onClick={handleReplay}>
                  Replay Opening <span aria-hidden="true">↑</span>
                </button>
              </div>
              <p className="intro-landing-hint">
                Scroll up anytime to reverse the particle field and box animation.
              </p>
            </section>
          )}
        </div>
      </div>

      {/* Minimal bottom progress line (clean, without text clutter) */}
      <div
        className="intro-telemetry"
        style={{
          justifyContent: 'flex-end',
          // Fade the progress rail out BEFORE the homepage starts appearing (reveal starts at 0.84)
          opacity: isHomepage ? 1 - smoothstep(0.76, 0.82, progress) : (progress > 0.94 ? 0 : 1),
          visibility: (isHomepage ? progress > 0.82 : progress > 0.96) ? 'hidden' : 'visible',
        }}
      >
        <div className="intro-progress-rail" aria-hidden="true">
          <div
            className="intro-progress-fill"
            style={{ transform: `scaleX(${progress.toFixed(4)})` }}
          />
        </div>
      </div>
    </div>
  );
}
