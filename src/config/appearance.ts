import type { FontId, ThemeId } from "../types";

export const themes: {
  id: ThemeId;
  name: string;
  description: string;
  colors: string[];
}[] = [
  {
    id: "violet",
    name: "Янтарное ядро",
    description: "Фирменная тёмная тема с янтарным акцентом",
    colors: ["#0b0a11", "#171321", "#ffb454"],
  },
  {
    id: "acid",
    name: "Кислотный импульс",
    description: "Кислотный неон на графитовом фоне",
    colors: ["#090d0b", "#142019", "#b7ff3c"],
  },
  {
    id: "light",
    name: "Арктический свет",
    description: "Чистая светлая тема",
    colors: ["#edf0f6", "#ffffff", "#6650c8"],
  },
  {
    id: "graphite",
    name: "Чистый графит",
    description: "Строгая чёрно-белая тема",
    colors: ["#050505", "#171717", "#dedede"],
  },
  {
    id: "ocean",
    name: "Глубокий океан",
    description: "Холодные синие и бирюзовые оттенки",
    colors: ["#071016", "#10212a", "#55d6e8"],
  },
];

export const accents = [
  { id: "violet", name: "Фиолетовый", value: "#a98aff" },
  { id: "icy", name: "Ледяной", value: "#55d6e8" },
  { id: "acid", name: "Кислотный", value: "#b7ff3c" },
  { id: "pink", name: "Розовый", value: "#ff78b7" },
  { id: "amber", name: "Янтарный", value: "#ffb454" },
];

export const fonts: { id: FontId; name: string; family: string }[] = [
  { id: "inter", name: "Segoe UI", family: "'Segoe UI', sans-serif" },
  { id: "geist", name: "Segoe UI Variable", family: "'Segoe UI Variable', 'Segoe UI', sans-serif" },
  { id: "manrope", name: "Arial", family: "'Arial', sans-serif" },
  { id: "space", name: "Trebuchet MS", family: "'Trebuchet MS', sans-serif" },
  { id: "outfit", name: "Arial Narrow", family: "'Arial Narrow', Arial, sans-serif" },
  { id: "rubik", name: "Tahoma", family: "'Tahoma', sans-serif" },
  { id: "sora", name: "Verdana", family: "'Verdana', sans-serif" },
  { id: "mono", name: "Consolas", family: "'Consolas', monospace" },
];

export const textScales = [
  { id: "xs", name: "Очень мелкий · 82%" },
  { id: "sm", name: "Мелкий · 88%" },
  { id: "md", name: "Стандартный · 94%" },
  { id: "lg", name: "Крупный · 102%" },
  { id: "xl", name: "Очень крупный · 110%" },
];


export const themeColors: Record<ThemeId, string> = {
  violet: "#09090f",
  acid: "#080d0a",
  light: "#eef0f5",
  graphite: "#050505",
  ocean: "#071016",
};
