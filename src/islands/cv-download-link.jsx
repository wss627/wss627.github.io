import { useEffect, useState } from "react";

const CV_VERSION = "20261212";
const DARK_CV_HREF = `/shao-shiuan-lucy-wang-cv-2026.pdf?v=${CV_VERSION}`;
const LIGHT_CV_HREF = `/shao-shiuan-lucy-wang-cv-2026-light.pdf?v=${CV_VERSION}`;

// Astro would wrap .astro children in an <astro-slot> element, which breaks the
// `a:hover > .arrow` rule. So the link text comes in as props and renders here, giving
// the same DOM as app/page.js: `{label} <span class="arrow">` or, with `note`,
// `{label} <span>{note}</span><span class="arrow">`. `children` still wins if given.
export default function CvDownloadLink({ className, children, label, note }) {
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
      {children ?? (
        <>
          {`${label} `}
          {note ? <span>{note}</span> : null}
          <span aria-hidden="true" className="arrow">→</span>
        </>
      )}
    </a>
  );
}
