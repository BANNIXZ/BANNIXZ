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

export type InterfaceDensity = "comfortable" | "compact";
export type MotionStyle = "fluid" | "precise" | "reduced";

function readBooleanPreference(key: string, fallback: boolean): boolean {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : saved === "true";
  } catch {
    return fallback;
  }
}

function readDensity(): InterfaceDensity {
  try {
    return localStorage.getItem("xeon-interface-density") === "compact"
      ? "compact"
      : "comfortable";
  } catch {
    return "comfortable";
  }
}

function readMotionStyle(): MotionStyle {
  try {
    const saved = localStorage.getItem("xeon-motion-style");
    return saved === "precise" || saved === "reduced" ? saved : "fluid";
  } catch {
    return "fluid";
  }
}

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
  const [interfaceDensity, setInterfaceDensity] =
    useState<InterfaceDensity>(readDensity);
  const [motionStyle, setMotionStyle] =
    useState<MotionStyle>(readMotionStyle);
  const [ambientEffects, setAmbientEffects] = useState(() =>
    readBooleanPreference("xeon-ambient-effects", true)
  );
  const [showStartupScreen, setShowStartupScreen] = useState(() =>
    readBooleanPreference("xeon-show-startup-screen", true)
  );
  const [rememberLastPage, setRememberLastPage] = useState(() =>
    readBooleanPreference("xeon-remember-last-page", false)
  );

  useEffect(() => {
    const root = document.documentElement;
    const accentItem = accents.find(
      (item) => item.value.toLowerCase() === accent.toLowerCase()
    );

    // data-perf управляется только App.tsx, чтобы смена темы или акцента
    // не могла случайно вернуть предыдущий профиль производительности.
    root.dataset.theme = theme;
    root.dataset.accent = rainbowAccent ? "rainbow" : accentItem?.id ?? "custom";
    root.dataset.accentMode = rainbowAccent ? "rainbow" : "solid";
    root.dataset.font = font;
    root.dataset.textScale = textScale;
    root.dataset.density = interfaceDensity;
    root.dataset.motionStyle = motionStyle;
    root.dataset.effects = ambientEffects ? "on" : "off";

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
      localStorage.setItem("xeon-interface-density", interfaceDensity);
      localStorage.setItem("xeon-motion-style", motionStyle);
      localStorage.setItem("xeon-ambient-effects", String(ambientEffects));
      localStorage.setItem("xeon-show-startup-screen", String(showStartupScreen));
      localStorage.setItem("xeon-remember-last-page", String(rememberLastPage));
    } catch {
      // Игнорируем недоступность localStorage.
    }
  }, [
    theme,
    accent,
    font,
    textScale,
    rainbowAccent,
    interfaceDensity,
    motionStyle,
    ambientEffects,
    showStartupScreen,
    rememberLastPage,
  ]);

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
    interfaceDensity,
    setInterfaceDensity,
    motionStyle,
    setMotionStyle,
    ambientEffects,
    setAmbientEffects,
    showStartupScreen,
    setShowStartupScreen,
    rememberLastPage,
    setRememberLastPage,
  };
}
