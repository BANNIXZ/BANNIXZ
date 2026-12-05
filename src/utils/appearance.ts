import { fonts, themes, textScales } from "../config/appearance";
import type { FontId, ThemeId } from "../types";

export function readSavedTheme(): ThemeId {
  try {
    const saved = localStorage.getItem("xeon-theme");
    return themes.some((item) => item.id === saved)
      ? (saved as ThemeId)
      : "violet";
  } catch {
    return "violet";
  }
}

export function readSavedAccent(): string {
  try {
    return localStorage.getItem("xeon-accent") || "#ffb454";
  } catch {
    return "#ffb454";
  }
}

export function readSavedFont(): FontId {
  try {
    const saved = localStorage.getItem("xeon-font");
    return fonts.some((item) => item.id === saved)
      ? (saved as FontId)
      : "inter";
  } catch {
    return "inter";
  }
}

export function readSavedScale(): string {
  try {
    const saved = localStorage.getItem("xeon-text-scale");
    return textScales.some((item) => item.id === saved)
      ? saved!
      : "md";
  } catch {
    return "md";
  }
}

/* =========================================================
   ХЕЛПЕРЫ
   ========================================================= */
export function hexToRgb(hex: string): string | null {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return null;

  const full =
    clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean;

  const num = parseInt(full, 16);
  return `${(num >> 16) & 255},${(num >> 8) & 255},${num & 255}`;
}
