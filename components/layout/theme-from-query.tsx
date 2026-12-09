"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

/** ?theme=light|dark force le thème (pratique pour une projection ou une capture). */
export function ThemeFromQuery() {
  const { setTheme } = useTheme();
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("theme");
    if (t === "light" || t === "dark") setTheme(t);
  }, [setTheme]);
  return null;
}
