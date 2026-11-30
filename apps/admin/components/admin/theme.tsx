"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export type AdminTheme = "dark" | "light";

const ThemeContext = createContext<{ theme: AdminTheme; toggle: () => void }>({ theme: "dark", toggle: () => {} });

export const useAdminTheme = () => useContext(ThemeContext);

// Classes for anything rendered outside the shell (dialogs), so it gets the admin look.
export const useScopeClass = () => `admin-scope${useAdminTheme().theme === "dark" ? " dark" : ""}`;

// Dark-first; the choice is kept in a cookie so the server renders it without a flash.
export function AdminThemeProvider({ initial, children }: { initial: AdminTheme; children: ReactNode }) {
  const [theme, setTheme] = useState<AdminTheme>(initial);
  const toggle = () =>
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      document.cookie = `admin_theme=${next}; path=/admin; max-age=31536000; samesite=lax`;
      return next;
    });
  return (
    <ThemeContext.Provider value={{ theme, toggle }}>
      <div className={`admin-scope admin-shell${theme === "dark" ? " dark" : ""}`}>{children}</div>
    </ThemeContext.Provider>
  );
}
