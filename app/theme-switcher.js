"use client";

import { useEffect, useState } from "react";

function Icon({ type }) {
  return type === "sun"
    ? <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
    : <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.2 15.1A8.7 8.7 0 0 1 8.9 3.8 8.8 8.8 0 1 0 20.2 15.1Z"/></svg>;
}

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);

  function chooseTheme(nextTheme) {
    document.documentElement.dataset.theme = nextTheme;
    try { window.localStorage.setItem("lucy-studio-theme", nextTheme); } catch {}
    setTheme(nextTheme);
  }

  return <div className="theme-switcher" role="group" aria-label="Colour theme">
    <button type="button" aria-pressed={theme === "dark"} aria-label="Use dark mode" onClick={() => chooseTheme("dark")}>
      <Icon type="moon" /><span>DARK</span>
    </button>
    <button type="button" aria-pressed={theme === "light"} aria-label="Use light mode" onClick={() => chooseTheme("light")}>
      <Icon type="sun" /><span>LIGHT</span>
    </button>
  </div>;
}
