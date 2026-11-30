"use client";

import { useEffect, useRef, useState } from "react";

export default function ViewCounter({
  count,
  className = "collab-reel-count",
  suffix = "+",
  delay = 0,
  duration = 1500,
}) {
  const target = Number.isFinite(Number(count)) && count !== null && count !== "" ? Number(count) : null;
  const elementRef = useRef(null);
  const [value, setValue] = useState(target === null ? null : 0);

  useEffect(() => {
    if (target === null) {
      setValue(null);
      return undefined;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return undefined;
    }

    let frame = 0;
    let timer = 0;
    let started = false;

    const runAnimation = () => {
      if (started) return;
      started = true;
      timer = window.setTimeout(() => {
        const t0 = performance.now();
        const animate = (now) => {
          const progress = Math.min((now - t0) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 4);
          setValue(Math.round(target * eased));
          if (progress < 1) {
            frame = requestAnimationFrame(animate);
          } else {
            setValue(target);
          }
        };
        frame = requestAnimationFrame(animate);
      }, delay);
    };

    const node = elementRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      runAnimation();
      return () => {
        window.clearTimeout(timer);
        cancelAnimationFrame(frame);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          runAnimation();
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, delay, duration]);

  return (
    <strong ref={elementRef} className={className}>
      {value === null ? "—" : `${value.toLocaleString("en-US")}${suffix}`}
    </strong>
  );
}
