import { fonts, themes, textScales } from "../config/appearance";
import type { FontId, ThemeId } from "../types";

/**
 * First-run migration for the Nebula visual generation.
 * Previous versions persist "graphite" and compact navigation; those old
 * presentation defaults must not override the new reference design.
 * User theme selections made after this migration are always respected.
 */
const NEBULA_MIGRATION_KEY = "xeon-nebula-v2-theme-migrated";

export function readSavedTheme(): ThemeId {
  try {
    const migrated = localStorage.getItem(NEBULA_MIGRATION_KEY) === "true";
    const saved = localStorage.getItem("xeon-theme");

    if (!migrated) {
      localStorage.setItem(NEBULA_MIGRATION_KEY, "true");
      localStorage.setItem("xeon-theme", "violet");
      return "violet";
    }

    return themes.some((item) => item.id === saved)
      ? (saved as ThemeId)
      : "violet";
  } catch {
    return "violet";
  }
}

export function readSavedAccent(): string {
  try {
    return localStorage.getItem("xeon-accent") || "#a98aff";
  } catch {
    return "#a98aff";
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

/* Shared appearance helpers */
export function hexToRgb(hex: string): string | null {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return null;

  const full = clean.length === 3
    ? clean.split("").map((c) => c + c).join("")
    : clean;

  const num = parseInt(full, 16);
  return `${(num >> 16) & 255},${(num >> 8) & 255},${num & 255}`;
}
