import type { LucideIcon } from "lucide-react";

export type ThemeId = "violet" | "acid" | "light" | "graphite" | "ocean";

export type FontId =
  | "inter"
  | "geist"
  | "mono"
  | "manrope"
  | "space"
  | "outfit"
  | "rubik"
  | "sora";

export type PageId =
  | "dashboard"
  | "updates"
  | "monitoring"
  | "gaming"
  | "ai"
  | "files"
  | "network"
  | "audio"
  | "automation"
  | "windows"
  | "settings"
  | "help";

export type NavItem = {
  id: PageId;
  label: string;
  icon: LucideIcon;
  description: string;
};

export type PageInfo = {
  title: string;
  subtitle: string;
  eyebrow: string;
};
