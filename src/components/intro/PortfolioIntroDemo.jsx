import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { mountIntroScene } from './cube-scene';
import CreativeLineArt from './CreativeLineArt';
import './portfolio-intro.css';

gsap.registerPlugin(ScrollTrigger);

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function getStageMeta(progress) {
  if (progress < 0.2) return { index: '01', name: 'Closed Cube' };
  if (progress < 0.4) return { index: '02', name: 'Opening the Box' };
  if (progress < 0.55) return { index: '03', name: 'Photography' };
  if (progress < 0.7) return { index: '04', name: 'Video Production' };
  if (progress < 0.8) return { index: '05', name: 'Design & Travel' };
  if (progress < 0.85) return { index: '06', name: 'Gathering' };
  if (progress < 0.9) return { index: '07', name: 'Paper Crumple' };
  if (progress < 0.96) return { index: '08', name: 'Paper Unfold' };
  return { index: '09', name: 'Portfolio Reveal' };
}

export default function PortfolioIntroDemo({ homeHref = '/' }) {
  const rootRef = useRef(null);
  const trackRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneControllerRef = useRef(null);
  const triggerRef = useRef(null);

  const [progress, setProgress] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const currentMobile = mobileQuery.matches;
    const currentReduced = motionQuery.matches;
    setIsMobile(currentMobile);
    setReducedMotion(currentReduced);

    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!canvas || !track) return undefined;

    const controller = mountIntroScene(canvas, {
      isMobile: currentMobile,
      reducedMotion: currentReduced,
    });
    sceneControllerRef.current = controller;

    // Optional preview query param (?p=0.55) to jump directly to any stage for inspection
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
      sceneControllerRef.current = null;
    };
  }, []);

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
    scrollToProgress(1);
  };

  const handleReplay = () => {
    scrollToProgress(0);
  };

  const handleSelectArtwork = (item) => {
    setToast(`${item.discipline} → links to ${item.section} on your real portfolio`);
    window.setTimeout(() => {
      setToast((prev) => (prev.startsWith(item.discipline) ? '' : prev));
    }, 2800);
  };

  const stage1Opacity = 1 - smoothstep(0.14, 0.23, progress);
  const revealOpacity = smoothstep(0.955, 0.992, progress);
  const revealTranslate = (1 - revealOpacity) * 24;
  const stageMeta = getStageMeta(progress);
  const pct = Math.round(progress * 100);

  return (
    <div className="intro-demo-root" ref={rootRef}>
      <header className="intro-topbar">
        <a className="intro-brand-mark" href={homeHref} aria-label="Back to LUCY PORTFOLIO homepage">
          <span>LUCY PORTFOLIO®</span>
          <span className="intro-demo-pill">Intro Preview</span>
        </a>
        {progress < 0.97 ? (
          <button type="button" className="intro-skip-btn" onClick={handleSkip}>
            Skip Intro <span aria-hidden="true">→</span>
          </button>
        ) : (
          <button type="button" className="intro-skip-btn" onClick={handleReplay}>
            Replay <span aria-hidden="true">↺</span>
          </button>
        )}
      </header>

      <div className="intro-scroll-track" ref={trackRef}>
        <div className="intro-stage">
          <div className="intro-ambient-backdrop" aria-hidden="true" />
          <canvas
            ref={canvasRef}
            className="intro-canvas"
            aria-label="Interactive 3D translucent frosted glass cube and paper unfolding animation"
          />

          {/* Stage 1 (0–20%): Closed Cube HUD */}
          <div
            className="intro-stage1-hud"
            style={{ opacity: stage1Opacity, visibility: stage1Opacity < 0.01 ? 'hidden' : 'visible' }}
          >
            <p className="intro-stage1-name">LUCY WANG</p>
            <div className="intro-scroll-cue">
              <span className="intro-scroll-cue-label">Scroll to unfold</span>
              <span className="intro-scroll-line" aria-hidden="true" />
            </div>
          </div>

          {/* Stage 3 (40–85%): Custom fine-line SVG creative illustrations */}
          <CreativeLineArt
            progress={progress}
            isMobile={isMobile}
            onSelectItem={handleSelectArtwork}
          />

          {/* Stage 6.4 (96–100%): Final Landing Page Reveal */}
          <section
            className="intro-landing-reveal"
            aria-hidden={revealOpacity < 0.1}
            style={{
              opacity: revealOpacity,
              transform: `translate3d(0, ${revealTranslate.toFixed(1)}px, 0)`,
              pointerEvents: revealOpacity > 0.65 ? 'auto' : 'none',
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
              Scroll up anytime to reverse the paper unfold and box animation.
            </p>
          </section>
        </div>
      </div>

      {/* Bottom telemetry bar for previewing scroll percentages & phases */}
      <div className="intro-telemetry" style={{ opacity: progress > 0.985 ? 0 : 1 }}>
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
