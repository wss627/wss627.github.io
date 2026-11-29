"use client";

import { useEffect, useState } from "react";

export default function ViewCounter({ count }) {
  const target = Number.isFinite(Number(count)) && count !== null ? Number(count) : null;
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (target === null) return;
    const start = Math.max(0, target - 1000);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    let frame;
    const started = performance.now();
    const duration = 1400;
    const animate = (now) => {
      const progress = Math.min((now - started) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(start + (target - start) * eased));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return <strong className="collab-reel-count">{value === null ? "—" : `${value.toLocaleString("en-IE")}+`}</strong>;
}
