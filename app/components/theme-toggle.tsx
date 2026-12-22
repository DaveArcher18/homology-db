"use client";

import { useEffect, useState } from "react";

type Theme = "system" | "light" | "dark";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    const saved = localStorage.getItem("theme") as Theme | null;
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
      document.documentElement.setAttribute("data-theme", saved);
    }
  }, []);

  function cycle() {
    const next: Theme = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
    setTheme(next);
    if (next === "system") {
      document.documentElement.removeAttribute("data-theme");
      localStorage.removeItem("theme");
    } else {
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
    }
  }

  return (
    <button
      type="button"
      onClick={cycle}
      className="theme-toggle"
      title="Cycle theme: system, light, dark"
      aria-label={`Theme: ${theme}. Cycle theme.`}
    >
      <span aria-hidden="true">◐</span>
      <span>
        Theme<span className="theme-value">: {theme}</span>
      </span>
    </button>
  );
}
