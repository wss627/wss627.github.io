import React, { useEffect, useRef, useState } from 'react';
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
  if (progress < 0.18) return { index: '01', name: 'Organic Glass Cube' };
  if (progress < 0.38) return { index: '02', name: 'Unfolding Box' };
  if (progress < 0.56) return { index: '03', name: 'Photography & Video' };
  if (progress < 0.72) return { index: '04', name: 'Design & Travel' };
  if (progress < 0.88) return { index: '05', name: 'Particle Dissolution' };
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

  const [enabled, setEnabled] = useState(!isHomepage);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hoveredIcon, setHoveredIcon] = useState(null);
  const [toast, setToast] = useState('');

  // Decide on mount whether to activate the homepage intro (respecting sessionStorage & deep links)
  useEffect(() => {
    if (!isHomepage) {
      setEnabled(true);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const forceShow = params.get('intro') === '1' || params.has('p');
    const hasDeepLink = params.has('project') || Boolean(window.location.hash && window.location.hash !== '#home');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReducedMotion(prefersReduced);

    if (forceShow) {
      setEnabled(true);
      return;
    }

    if (hasDeepLink || prefersReduced) {
      setEnabled(false);
      return;
    }

    try {
      const seen = window.sessionStorage.getItem(SESSION_KEY) === '1';
      setEnabled(!seen);
    } catch {
      setEnabled(true);
    }
  }, [isHomepage]);

  useEffect(() => {
    if (!enabled) return undefined;

    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const currentMobile = mobileQuery.matches;
    const currentReduced = motionQuery.matches;
    setReducedMotion(currentReduced);

    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!canvas || !track) return undefined;

    const controller = mountIntroScene(canvas, {
      isMobile: currentMobile,
      reducedMotion: currentReduced,
      onHoverIcon: (info) => setHoveredIcon(info),
      onSelectIcon: (spec) => {
        if (isHomepage) {
          try {
            window.sessionStorage.setItem(SESSION_KEY, '1');
          } catch {
            // ignore storage errors
          }
          const targetEl = document.querySelector(spec.section);
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: currentReduced ? 'auto' : 'smooth' });
            return;
          }
        }
        setToast(`${spec.discipline} → ${spec.section}`);
        window.setTimeout(() => {
          setToast((prev) => (prev.startsWith(spec.discipline) ? '' : prev));
        }, 2600);
      },
    });

    const params = new URLSearchParams(window.location.search);
    const presetParam = params.get('p');
    let lockPreset = presetParam !== null && !Number.isNaN(Number(presetParam));

    const scrubState = { p: lockPreset ? clamp(Number(presetParam), 0, 1) : 0 };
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
          scrub: currentReduced ? true : 0.55,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (lockPreset) return;
            const p = clamp(self.progress, 0, 1);
            controller.setProgress(p);
            setProgress(p);
            if (isHomepage && p >= 0.98) {
              try {
                window.sessionStorage.setItem(SESSION_KEY, '1');
              } catch {
                // ignore
              }
            }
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
      controller.dispose();
    };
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
      try {
        window.sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // ignore
      }
      const track = trackRef.current;
      const destY = track ? Math.max(0, track.offsetTop + track.offsetHeight - window.innerHeight) : 0;
      window.scrollTo({
        top: destY,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
      return;
    }
    scrollToProgress(1);
  };

  const handleReplay = () => {
    scrollToProgress(0);
  };

  // Smooth stage opacity curves:
  // On homepage mode, the #080B12 backdrop fades 85% -> 96% while luminous particles drift across the REAL homepage!
  const stage1Opacity = 1 - smoothstep(0.12, 0.2, progress);
  const backdropOpacity = isHomepage ? 1 - smoothstep(0.84, 0.96, progress) : 1;
  const stageOpacity = isHomepage ? 1 - smoothstep(0.96, 0.996, progress) : 1;
  const demoRevealOpacity = isHomepage ? 0 : smoothstep(0.93, 0.985, progress);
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
          opacity: isHomepage ? stageOpacity : 1,
          visibility: isHomepage && stageOpacity < 0.02 ? 'hidden' : 'visible',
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
            opacity: stageOpacity,
            pointerEvents: overlayInteractive ? 'auto' : 'none',
            visibility: stageOpacity < 0.01 ? 'hidden' : 'visible',
          }}
        >
          {/* Deep navy-black backdrop + ethereal mist ribbons (fades out at 84-96% on homepage to unveil live site) */}
          <div
            className="intro-ambient-backdrop"
            style={{ opacity: backdropOpacity }}
            aria-hidden="true"
          >
            <svg className="intro-silk-ribbons" viewBox="0 0 1440 900" fill="none" preserveAspectRatio="xMidYMid slice">
              <defs>
                <linearGradient id="silkGradA" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8FC5FF" stopOpacity="0" />
                  <stop offset="45%" stopColor="#609CFF" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#398BFF" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="silkGradB" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#9ED0FF" stopOpacity="0" />
                  <stop offset="52%" stopColor="#398BFF" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#8FC5FF" stopOpacity="0" />
                </linearGradient>
                <filter id="silkBlur" x="-10%" y="-10%" width="120%" height="120%">
                  <feGaussianBlur stdDeviation="14" />
                </filter>
              </defs>
              <path
                d="M-80 280 C 180 180, 260 60, 420 -40 C 310 120, 210 240, -60 350 Z"
                fill="url(#silkGradA)"
                filter="url(#silkBlur)"
              />
              <path
                d="M-60 390 C 160 440, 340 520, 520 500"
                stroke="url(#silkGradA)"
                strokeWidth="1.8"
                strokeOpacity="0.45"
              />
              <path
                d="M920 690 C 1120 710, 1280 610, 1520 430 C 1390 610, 1220 755, 960 725 Z"
                fill="url(#silkGradB)"
                filter="url(#silkBlur)"
              />
              <path
                d="M940 705 C 1150 715, 1300 605, 1510 445"
                stroke="#8FC5FF"
                strokeWidth="1.4"
                strokeOpacity="0.34"
              />
            </svg>
          </div>

          <canvas
            ref={canvasRef}
            className="intro-canvas"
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

      {/* Subtle bottom telemetry bar */}
      <div
        className="intro-telemetry"
        style={{
          opacity: progress > 0.94 ? 0 : 1,
          visibility: progress > 0.96 ? 'hidden' : 'visible',
        }}
      >
        <span className="intro-phase-label">
          <strong>{stageMeta.index}</strong> / {stageMeta.name} · {String(pct).padStart(2, '0')}%
        </span>
        <div className="intro-progress-rail" aria-hidden="true">
          <div
            className="intro-progress-fill"
            style={{ transform: `scaleX(${progress.toFixed(4)})` }}
          />
        </div>
      </div>

      {toast && (
        <div className="intro-click-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
