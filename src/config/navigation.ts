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
        description: "Сводка компонентов и быстрый доступ к функциям",
      },
      {
        id: "updates",
        label: "Журнал обновлений",
        icon: History,
        description: "История выпусков и список изменений",
      },
      {
        id: "monitoring",
        label: "Мониторинг",
        icon: Activity,
        description: "Загрузка, температуры и датчики оборудования",
      },
      {
        id: "gaming",
        label: "Игровой центр",
        icon: Gamepad2,
        description: "Игры и профили производительности",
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
        description: "Интеллектуальные инструменты и локальные функции",
      },
      {
        id: "files",
        label: "Файловый центр",
        icon: FolderOpen,
        description: "Файлы, накопители и свободное пространство",
      },
      {
        id: "network",
        label: "Сеть",
        icon: Network,
        description: "Состояние подключения и сетевой трафик",
      },
      {
        id: "audio",
        label: "Аудио",
        icon: Volume2,
        description: "Устройства вывода и параметры звука",
      },
      {
        id: "automation",
        label: "Автоматизация",
        icon: WandSparkles,
        description: "Повторяющиеся действия и сценарии",
      },
      {
        id: "windows",
        label: "Инструменты Windows",
        icon: ShieldCheck,
        description: "Системные инструменты и обслуживание Windows",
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
    subtitle: "Состояние компонентов и текущая нагрузка компьютера.",
    eyebrow: "ОБЗОР КОМПЬЮТЕРА",
  },
  updates: {
    title: "Журнал обновлений",
    subtitle: "История выпусков и изменения приложения.",
    eyebrow: "ИСТОРИЯ ПРОЕКТА",
  },
  monitoring: {
    title: "Мониторинг",
    subtitle: "Загрузка, температуры и доступные датчики компонентов.",
    eyebrow: "СИСТЕМНЫЕ ДАННЫЕ",
  },
  gaming: {
    title: "Игровой центр",
    subtitle: "Игры и профили производительности.",
    eyebrow: "ИГРОВОЕ ПРОСТРАНСТВО",
  },
  ai: {
    title: "AI-помощник",
    subtitle: "Интеллектуальные инструменты XEON HUB.",
    eyebrow: "ИНТЕЛЛЕКТУАЛЬНЫЕ ФУНКЦИИ",
  },
  files: {
    title: "Файловый центр",
    subtitle: "Файлы, накопители и доступное пространство.",
    eyebrow: "УПРАВЛЕНИЕ ФАЙЛАМИ",
  },
  network: {
    title: "Сеть",
    subtitle: "Состояние адаптеров и передача данных.",
    eyebrow: "СЕТЬ И ПОДКЛЮЧЕНИЯ",
  },
  audio: {
    title: "Аудио",
    subtitle: "Устройства воспроизведения и настройки звука.",
    eyebrow: "УПРАВЛЕНИЕ ЗВУКОМ",
  },
  automation: {
    title: "Автоматизация",
    subtitle: "Сценарии для повторяющихся действий.",
    eyebrow: "СИСТЕМА СЦЕНАРИЕВ",
  },
  windows: {
    title: "Инструменты Windows",
    subtitle: "Инструменты обслуживания и диагностики Windows.",
    eyebrow: "СИСТЕМНЫЕ ИНСТРУМЕНТЫ",
  },
  settings: {
    title: "Настройки",
    subtitle: "Внешний вид, производительность и поведение XEON HUB.",
    eyebrow: "ПАРАМЕТРЫ ПРИЛОЖЕНИЯ",
  },
  help: {
    title: "Центр помощи",
    subtitle: "Сведения о приложении и справочные материалы.",
    eyebrow: "ИНФОРМАЦИЯ О ПРОЕКТЕ",
  },
};


export const allNavItems: NavItem[] = [
  ...navigation.flatMap((group) => group.items),
  { id: "settings", label: "Настройки", icon: Settings2, description: "Внешний вид и параметры приложения" },
  { id: "help", label: "Центр помощи", icon: CircleHelp, description: "Сведения о XEON HUB" },
];
