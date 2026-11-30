"use client";

import { useEffect } from "react";

const TOP_REVEAL_OFFSET = 72;
const SCROLL_DELTA_THRESHOLD = 3;
const SCROLL_IDLE_MS = 220;

export default function StickyHeaderController() {
  useEffect(() => {
    const root = document.documentElement;
    let lastY = Math.max(0, window.scrollY);
    let idleTimer = null;

    const showHeader = () => {
      if (root.dataset.headerHidden) {
        delete root.dataset.headerHidden;
      }
    };

    const hideHeader = () => {
      if (root.dataset.headerHidden !== "true") {
        root.dataset.headerHidden = "true";
      }
    };

    const scheduleReveal = () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
      idleTimer = window.setTimeout(() => {
        idleTimer = null;
        showHeader();
      }, SCROLL_IDLE_MS);
    };

    const onScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastY;
      lastY = currentY;

      if (currentY <= TOP_REVEAL_OFFSET) {
        if (idleTimer !== null) {
          window.clearTimeout(idleTimer);
          idleTimer = null;
        }
        showHeader();
        return;
      }

      if (delta > SCROLL_DELTA_THRESHOLD) {
        hideHeader();
        scheduleReveal();
      } else if (delta < -SCROLL_DELTA_THRESHOLD) {
        if (idleTimer !== null) {
          window.clearTimeout(idleTimer);
          idleTimer = null;
        }
        showHeader();
      } else if (root.dataset.headerHidden === "true") {
        scheduleReveal();
      }
    };

    const onScrollEnd = () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
      showHeader();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", onScrollEnd, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", onScrollEnd);
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
      showHeader();
    };
  }, []);

  return null;
}
