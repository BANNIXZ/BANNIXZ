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
    subtitle: "Всё самое важное — в одном месте.",
    eyebrow: "ЦЕНТР УПРАВЛЕНИЯ",
  },
  updates: {\n    title: "Журнал обновлений",\n    subtitle: "История версий и развитие XEON HUB.",\n    eyebrow: "ИСТОРИЯ ПРОЕКТА",\n  },\n  monitoring: {
    title: "Мониторинг",
    subtitle: "Состояние и производительность компьютера.",
    eyebrow: "СИСТЕМНЫЕ ДАННЫЕ",
  },
  gaming: {
    title: "Игровой центр",
    subtitle: "Игры, игровые профили и инструменты.",
    eyebrow: "ИГРОВОЕ ПРОСТРАНСТВО",
  },
  ai: {
    title: "AI-помощник",
    subtitle: "Интеллектуальный помощник под твоим контролем.",
    eyebrow: "ИНТЕЛЛЕКТУАЛЬНЫЕ ФУНКЦИИ",
  },
  files: {
    title: "Файловый центр",
    subtitle: "Файлы, диски и рабочее пространство.",
    eyebrow: "УПРАВЛЕНИЕ ФАЙЛАМИ",
  },
  network: {
    title: "Сеть",
    subtitle: "Подключения, трафик и диагностика.",
    eyebrow: "СЕТЬ И ПОДКЛЮЧЕНИЯ",
  },
  audio: {
    title: "Аудио",
    subtitle: "Звуковые устройства и управление аудио.",
    eyebrow: "УПРАВЛЕНИЕ ЗВУКОМ",
  },
  automation: {
    title: "Автоматизация",
    subtitle: "Создавай собственные сценарии.",
    eyebrow: "СИСТЕМА СЦЕНАРИЕВ",
  },
  windows: {
    title: "Инструменты Windows",
    subtitle: "Обслуживание и настройка операционной системы.",
    eyebrow: "СИСТЕМНЫЕ ИНСТРУМЕНТЫ",
  },
  settings: {
    title: "Настройки",
    subtitle: "Настрой XEON HUB под себя.",
    eyebrow: "ПАРАМЕТРЫ ПРИЛОЖЕНИЯ",
  },
  help: {
    title: "Центр помощи",
    subtitle: "Информация о проекте и его текущем состоянии.",
    eyebrow: "ИНФОРМАЦИЯ О ПРОЕКТЕ",
  },
};


export const allNavItems: NavItem[] = [
  ...navigation.flatMap((group) => group.items),
  { id: "settings", label: "Настройки", icon: Settings2, description: "Внешний вид и параметры приложения" },
  { id: "help", label: "Центр помощи", icon: CircleHelp, description: "Сведения о XEON HUB" },
];
