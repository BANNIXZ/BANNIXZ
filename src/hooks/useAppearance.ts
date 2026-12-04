import { useEffect, useState } from "react";
import { accents, themeColors } from "../config/appearance";
import type { FontId, ThemeId } from "../types";
import {
  hexToRgb,
  readSavedAccent,
  readSavedFont,
  readSavedScale,
  readSavedTheme,
} from "../utils/appearance";

export function useAppearance() {
  const [theme, setTheme] = useState<ThemeId>(readSavedTheme);
  const [accent, setAccent] = useState<string>(readSavedAccent);
  const [font, setFont] = useState<FontId>(readSavedFont);
  const [textScale, setTextScale] = useState<string>(readSavedScale);
  const [rainbowAccent, setRainbowAccent] = useState(() => {
    try {
      return localStorage.getItem("xeon-accent-mode") === "rainbow";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    const accentItem = accents.find(
      (item) => item.value.toLowerCase() === accent.toLowerCase()
    );

    root.dataset.perf = (() => { try { const saved = localStorage.getItem("xeon-performance-mode"); return saved === "ultra" || saved === "high" || saved === "balanced" || saved === "low" ? saved : "high"; } catch { return "high"; } })();
    root.dataset.theme = theme;
    root.dataset.accent = rainbowAccent ? "rainbow" : accentItem?.id ?? "amber";
    root.dataset.accentMode = rainbowAccent ? "rainbow" : "solid";
    root.dataset.font = font;
    root.dataset.textScale = textScale;

    if (rainbowAccent) {
      root.style.removeProperty("--accent");
      root.style.removeProperty("--accent-rgb");
    } else {
      root.style.setProperty("--accent", accent);
      const rgb = hexToRgb(accent);
      if (rgb) root.style.setProperty("--accent-rgb", rgb);
      else root.style.removeProperty("--accent-rgb");
    }

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", themeColors[theme] || "#09090f");

    try {
      localStorage.setItem("xeon-theme", theme);
      localStorage.setItem("xeon-accent", accent);
      localStorage.setItem("xeon-font", font);
      localStorage.setItem("xeon-text-scale", textScale);
      localStorage.setItem("xeon-accent-mode", rainbowAccent ? "rainbow" : "solid");
    } catch {
      // Игнорируем недоступность localStorage.
    }
  }, [theme, accent, font, textScale, rainbowAccent]);

  return {
    theme,
    setTheme,
    accent,
    setAccent,
    font,
    setFont,
    textScale,
    setTextScale,
    rainbowAccent,
    setRainbowAccent,
  };
}
