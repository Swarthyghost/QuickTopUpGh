"use client";

import { Icon } from "./Icons";

type Theme = "light" | "dark";

const current = (): Theme => {
  const set = document.documentElement.dataset.theme;
  if (set === "dark" || set === "light") return set;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

// Both icons render; CSS shows the right one for the active theme, so no state is needed.
export function ThemeToggle() {
  function toggle() {
    const next: Theme = current() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    // A cookie (not localStorage) so the server renders the right theme with no flash.
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <button type="button" className="icon-btn theme-toggle" onClick={toggle} aria-label="Toggle light and dark mode">
      <Icon name="moon" size={20} className="theme-toggle__moon" />
      <Icon name="sun" size={20} className="theme-toggle__sun" />
    </button>
  );
}
