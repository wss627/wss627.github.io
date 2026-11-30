"use client";

import { useEffect, useRef, useState } from "react";

export default function IdleSweepGrid({
  children,
  className = "",
  itemSelector = ":scope > article",
  intervalMs = 2600,
  resumeDelayMs = 320,
  paused = false,
  resetKey = "",
  showPauseToggle = false,
}) {
  const containerRef = useRef(null);
  const indexRef = useRef(0);
  const [isInteracting, setIsInteracting] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [userPaused, setUserPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [noHover, setNoHover] = useState(false);

  useEffect(() => {
    let scrollTimer = null;
    const handleScroll = () => {
      setIsScrolling(true);
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        setIsScrolling(false);
      }, 240);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.clearTimeout(scrollTimer);
    };
  }, []);

  useEffect(() => {
    indexRef.current = 0;
  }, [resetKey]);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hoverQuery = window.matchMedia("(hover: none)");
    const syncMedia = () => {
      setReducedMotion(motionQuery.matches);
      setNoHover(hoverQuery.matches);
    };
    syncMedia();
    motionQuery.addEventListener("change", syncMedia);
    hoverQuery.addEventListener("change", syncMedia);
    return () => {
      motionQuery.removeEventListener("change", syncMedia);
      hoverQuery.removeEventListener("change", syncMedia);
    };
  }, []);

  useEffect(() => {
    const handleVisibility = () => setIsTabVisible(!document.hidden);
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setIsInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        setIsInView(visible);
      },
      { threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;

    const clearAll = () => {
      node.querySelectorAll(".is-auto-focus").forEach((el) => {
        el.classList.remove("is-auto-focus");
      });
    };

    if (paused || userPaused || isInteracting || isScrolling || !isInView || !isTabVisible || reducedMotion || noHover) {
      clearAll();
      return undefined;
    }

    const items = Array.from(node.querySelectorAll(itemSelector));
    if (items.length === 0) {
      clearAll();
      return undefined;
    }

    const firstVisibleIndex = items.findIndex((el) => {
      const rect = el.getBoundingClientRect();
      return rect.bottom > 80 && rect.top < window.innerHeight - 80;
    });
    if (firstVisibleIndex >= 0) {
      indexRef.current = firstVisibleIndex;
    }

    let timerId = null;
    let intervalId = null;

    const applyIndex = (idx) => {
      clearAll();
      if (node.matches(":hover")) return;
      const target = items[idx % items.length];
      if (target) target.classList.add("is-auto-focus");
    };

    timerId = window.setTimeout(() => {
      applyIndex(indexRef.current);
      intervalId = window.setInterval(() => {
        indexRef.current = (indexRef.current + 1) % items.length;
        applyIndex(indexRef.current);
      }, intervalMs);
    }, resumeDelayMs);

    return () => {
      window.clearTimeout(timerId);
      window.clearInterval(intervalId);
      clearAll();
    };
  }, [paused, userPaused, isInteracting, isScrolling, isInView, isTabVisible, reducedMotion, noHover, itemSelector, intervalMs, resumeDelayMs, resetKey]);

  const handlePointerEnter = () => setIsInteracting(true);
  const handlePointerLeave = () => {
    const node = containerRef.current;
    if (node && node.contains(document.activeElement)) return;
    setIsInteracting(false);
  };
  const handleFocusCapture = () => setIsInteracting(true);
  const handleBlurCapture = (event) => {
    const node = containerRef.current;
    if (!node || !node.contains(event.relatedTarget)) {
      setIsInteracting(false);
    }
  };

  return (
    <>
      {showPauseToggle && !reducedMotion && !noHover && (
        <div className="sweep-motion-bar">
          <button
            type="button"
            className="sweep-motion-toggle"
            aria-pressed={userPaused}
            onClick={() => setUserPaused((prev) => !prev)}
          >
            {userPaused ? "Play preview" : "Pause preview"}
          </button>
        </div>
      )}
      <div
        ref={containerRef}
        className={className}
        onMouseEnter={handlePointerEnter}
        onMouseLeave={handlePointerLeave}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
      >
        {children}
      </div>
    </>
  );
}
