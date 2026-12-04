import {
  Activity, CircleHelp, FolderOpen, Gamepad2, History, LayoutDashboard,
  Network, Settings2, ShieldCheck, Sparkles, Volume2, WandSparkles,
} from "lucide-react";
import type { NavItem, PageId } from "../types";

export const navigation: { title: string; items: NavItem[] }[] = [
  {
    title: "ОСНОВНОЕ",
    items: [
      {
        id: "dashboard",
        label: "Главная",
        icon: LayoutDashboard,
        description: "Обзор системы и быстрый доступ",
      },
      {
        id: "updates",
        label: "Журнал обновлений",
        icon: History,
        description: "Версии, изменения и дорожная карта XEON HUB",
      },
      {
        id: "monitoring",
        label: "Мониторинг",
        icon: Activity,
        description: "Процессор, видеокарта, память и накопители",
      },
      {
        id: "gaming",
        label: "Игровой центр",
        icon: Gamepad2,
        description: "Игры, профили и игровой режим",
      },
    ],
  },
  {
    title: "ИНСТРУМЕНТЫ",
    items: [
      {
        id: "ai",
        label: "AI-помощник",
        icon: Sparkles,
        description: "Локальный и облачный интеллектуальный помощник",
      },
      {
        id: "files",
        label: "Файловый центр",
        icon: FolderOpen,
        description: "Файлы, диски и хранилища",
      },
      {
        id: "network",
        label: "Сеть",
        icon: Network,
        description: "Подключения, трафик и диагностика",
      },
      {
        id: "audio",
        label: "Аудио",
        icon: Volume2,
        description: "Звуковые устройства и микшер",
      },
      {
        id: "automation",
        label: "Автоматизация",
        icon: WandSparkles,
        description: "Сценарии и автоматические задачи",
      },
      {
        id: "windows",
        label: "Инструменты Windows",
        icon: ShieldCheck,
        description: "Обслуживание и настройка Windows",
      },
    ],
  },
];

export const pageInfo: Record<
  PageId,
  { title: string; subtitle: string; eyebrow: string }
> = {
  dashboard: {
    title: "Главная",
    subtitle: "Нагрузка и состояние оборудования.",
    eyebrow: "ЦЕНТР УПРАВЛЕНИЯ",
  },
  updates: {
    title: "Журнал обновлений",
    subtitle: "Изменения и новые возможности.",
    eyebrow: "ИСТОРИЯ ПРОЕКТА",
  },
  monitoring: {
    title: "Мониторинг",
    subtitle: "Загрузка CPU, памяти, дисков и сети.",
    eyebrow: "СИСТЕМНЫЕ ДАННЫЕ",
  },
  gaming: {
    title: "Игровой центр",
    subtitle: "Игры и игровые настройки.",
    eyebrow: "ИГРОВОЕ ПРОСТРАНСТВО",
  },
  ai: {
    title: "AI-помощник",
    subtitle: "Локальный помощник — в разработке.",
    eyebrow: "ИНТЕЛЛЕКТУАЛЬНЫЕ ФУНКЦИИ",
  },
  files: {
    title: "Файловый центр",
    subtitle: "Файлы и подключённые диски.",
    eyebrow: "УПРАВЛЕНИЕ ФАЙЛАМИ",
  },
  network: {
    title: "Сеть",
    subtitle: "Сетевые подключения и трафик.",
    eyebrow: "СЕТЬ И ПОДКЛЮЧЕНИЯ",
  },
  audio: {
    title: "Аудио",
    subtitle: "Устройства вывода и громкость.",
    eyebrow: "УПРАВЛЕНИЕ ЗВУКОМ",
  },
  automation: {
    title: "Автоматизация",
    subtitle: "Автоматические действия — в разработке.",
    eyebrow: "СИСТЕМА СЦЕНАРИЕВ",
  },
  windows: {
    title: "Инструменты Windows",
    subtitle: "Системные инструменты Windows.",
    eyebrow: "СИСТЕМНЫЕ ИНСТРУМЕНТЫ",
  },
  settings: {
    title: "Настройки",
    subtitle: "Внешний вид и работа приложения.",
    eyebrow: "ПАРАМЕТРЫ ПРИЛОЖЕНИЯ",
  },
  help: {
    title: "Центр помощи",
    subtitle: "Сведения о приложении.",
    eyebrow: "ИНФОРМАЦИЯ О ПРОЕКТЕ",
  },
};


export const allNavItems: NavItem[] = [
  ...navigation.flatMap((group) => group.items),
  { id: "settings", label: "Настройки", icon: Settings2, description: "Внешний вид и параметры приложения" },
  { id: "help", label: "Центр помощи", icon: CircleHelp, description: "Сведения о XEON HUB" },
];
