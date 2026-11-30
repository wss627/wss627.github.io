"use client";

import { useEffect, useState } from "react";

const THEME_COLORS = {
  dark: "#090B10",
  light: "#F5F0E8",
};

function syncThemeColorMeta(theme) {
  const color = THEME_COLORS[theme] || THEME_COLORS.dark;
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length > 0) {
    metas.forEach((meta) => {
      meta.removeAttribute("media");
      meta.setAttribute("content", color);
    });
  } else {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    document.head.appendChild(meta);
  }
}

function Icon({ type }) {
  return type === "sun" ? (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M20.2 15.1A8.7 8.7 0 0 1 8.9 3.8 8.8 8.8 0 1 0 20.2 15.1Z" />
    </svg>
  );
}

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState(null);

  useEffect(() => {
    const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    setTheme(current);
    syncThemeColorMeta(current);
  }, []);

  function chooseTheme(nextTheme) {
    document.documentElement.dataset.theme = nextTheme;
    syncThemeColorMeta(nextTheme);
    try {
      window.localStorage.setItem("lucy-studio-theme", nextTheme);
    } catch {}
    setTheme(nextTheme);
  }

  return (
    <div className="theme-switcher" role="group" aria-label="Colour theme">
      <button
        type="button"
        data-theme-choice="dark"
        aria-pressed={theme ? theme === "dark" : undefined}
        aria-label="Use dark mode"
        onClick={() => chooseTheme("dark")}
      >
        <Icon type="moon" />
        <span>DARK</span>
      </button>
      <button
        type="button"
        data-theme-choice="light"
        aria-pressed={theme ? theme === "light" : undefined}
        aria-label="Use light mode"
        onClick={() => chooseTheme("light")}
      >
        <Icon type="sun" />
        <span>LIGHT</span>
      </button>
    </div>
  );
}
