"use client";

import { useEffect, useState } from "react";

const DARK_CV_HREF = "/shao-shiuan-lucy-wang-cv-2026.pdf";
const LIGHT_CV_HREF = "/shao-shiuan-lucy-wang-cv-2026-light.pdf";

export default function CvDownloadLink({ className, children }) {
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    const readTheme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
    setTheme(readTheme());

    const observer = new MutationObserver(() => {
      setTheme(readTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const href = theme === "light" ? LIGHT_CV_HREF : DARK_CV_HREF;

  return (
    <a className={className} href={href} download="shao-shiuan-lucy-wang-cv-2026.pdf">
      {children}
    </a>
  );
}
