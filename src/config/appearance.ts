import type { FontId, ThemeId } from "../types";

export const themes: {
  id: ThemeId;
  name: string;
  description: string;
  colors: string[];
}[] = [
  {
    id: "violet",
    name: "Nebula",
    description: "Сине-фиолетовый градиент и светлые стеклянные панели",
    colors: ["#142879", "#5965d5", "#a98aff"],
  },
  {
    id: "acid",
    name: "Кислотный импульс",
    description: "Изумрудный градиент и светлые стеклянные панели",
    colors: ["#0b322b", "#237d78", "#b7ff3c"],
  },
  {
    id: "light",
    name: "Арктический свет",
    description: "Светлая голубая тема с мягкими стеклянными поверхностями",
    colors: ["#d9e8ff", "#bddbff", "#6650c8"],
  },
  {
    id: "graphite",
    name: "Чистый графит",
    description: "Тёмное стекло и холодные контрастные акценты",
    colors: ["#090e1b", "#30314a", "#dedede"],
  },
  {
    id: "ocean",
    name: "Глубокий океан",
    description: "Сине-бирюзовый градиент и светлые стеклянные панели",
    colors: ["#082d57", "#147f9e", "#55d6e8"],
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
  { id: "xs", name: "Очень мелкий · 78%" },
  { id: "sm", name: "Мелкий · 84%" },
  { id: "md", name: "Стандартный · 90%" },
  { id: "lg", name: "Крупный · 98%" },
  { id: "xl", name: "Очень крупный · 106%" },
];

export const themeColors: Record<ThemeId, string> = {
  violet: "#142879",
  acid: "#0b322b",
  light: "#d9e8ff",
  graphite: "#090e1b",
  ocean: "#082d57",
};
