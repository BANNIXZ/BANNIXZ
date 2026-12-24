import {
  Activity,
  CircleHelp,
  Cpu,
  FolderOpen,
  Gamepad2,
  HardDrive,
  History,
  LayoutDashboard,
  Network,
  Palette,
  Settings2,
  ShieldCheck,
  Sparkles,
  Volume2,
  WandSparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { NavItem, PageId } from "../types";

export type MonitoringSectionKey =
  | "CPU"
  | "GPU"
  | "RAM"
  | "BOARD"
  | "DISK"
  | "NET";

export type SidebarNavItem = {
  id: "dashboard" | "compute" | "storage-net" | "appearance" | "settings";
  page: PageId;
  label: string;
  description: string;
  icon: LucideIcon;
  monitoringSection?: MonitoringSectionKey;
  scrollTargetId?: string;
};

export const sidebarNavItems: SidebarNavItem[] = [
  {
    id: "dashboard",
    page: "dashboard",
    label: "Дашборд",
    description: "Сводка нагрузки, графики и статус оборудования",
    icon: LayoutDashboard,
  },
  {
    id: "compute",
    page: "monitoring",
    label: "Процессор / GPU",
    description: "Подробная телеметрия CPU, видеокарты, памяти и платы",
    icon: Cpu,
    monitoringSection: "CPU",
  },
  {
    id: "storage-net",
    page: "monitoring",
    label: "Диски / Сеть",
    description: "Накопители, SMART-датчики и сетевой трафик",
    icon: HardDrive,
    monitoringSection: "DISK",
  },
  {
    id: "appearance",
    page: "settings",
    label: "Профили оформления",
    description: "Темы Nebula, акценты и режимы производительности",
    icon: Palette,
    scrollTargetId: "settings-appearance",
  },
  {
    id: "settings",
    page: "settings",
    label: "Настройки",
    description: "Параметры интерфейса, опроса датчиков и поведения",
    icon: Settings2,
    scrollTargetId: "settings-top",
  },
];

export const navigation: { title: string; items: NavItem[] }[] = [
  {
    title: "Основное",
    items: [
      {
        id: "dashboard",
        label: "Дашборд",
        icon: LayoutDashboard,
        description: "Сводка компонентов, графики и быстрый обзор системы",
      },
      {
        id: "monitoring",
        label: "Мониторинг",
        icon: Activity,
        description: "Загрузка, температуры и подробные датчики оборудования",
      },
      {
        id: "updates",
        label: "Журнал обновлений",
        icon: History,
        description: "История выпусков и список изменений XEON HUB",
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
    title: "Инструменты",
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
    title: "Дашборд мониторинга",
    subtitle: "Состояние компонентов, нагрузка и сетевая активность в реальном времени.",
    eyebrow: "Обзор рабочей станции",
  },
  updates: {
    title: "Журнал обновлений",
    subtitle: "История выпусков и изменения приложения.",
    eyebrow: "История проекта",
  },
  monitoring: {
    title: "Датчики оборудования",
    subtitle: "Детальная телеметрия процессора, видеокарты, памяти, дисков и сети.",
    eyebrow: "Аппаратный мониторинг",
  },
  gaming: {
    title: "Игровой центр",
    subtitle: "Игры и профили производительности.",
    eyebrow: "Игровое пространство",
  },
  ai: {
    title: "AI-помощник",
    subtitle: "Интеллектуальные инструменты XEON HUB.",
    eyebrow: "Интеллектуальные функции",
  },
  files: {
    title: "Файловый центр",
    subtitle: "Файлы, накопители и доступное пространство.",
    eyebrow: "Управление файлами",
  },
  network: {
    title: "Сеть",
    subtitle: "Состояние адаптеров и передача данных.",
    eyebrow: "Сеть и подключения",
  },
  audio: {
    title: "Аудио",
    subtitle: "Устройства воспроизведения и настройки звука.",
    eyebrow: "Управление звуком",
  },
  automation: {
    title: "Автоматизация",
    subtitle: "Сценарии для повторяющихся действий.",
    eyebrow: "Система сценариев",
  },
  windows: {
    title: "Инструменты Windows",
    subtitle: "Инструменты обслуживания и диагностики Windows.",
    eyebrow: "Системные инструменты",
  },
  settings: {
    title: "Настройки",
    subtitle: "Внешний вид, профили производительности и параметры XEON HUB.",
    eyebrow: "Параметры приложения",
  },
  help: {
    title: "Центр помощи",
    subtitle: "Сведения о приложении и справочные материалы.",
    eyebrow: "Информация о проекте",
  },
};

export const allNavItems: NavItem[] = [
  ...navigation.flatMap((group) => group.items),
  {
    id: "settings",
    label: "Настройки",
    icon: Settings2,
    description: "Внешний вид, профили графики и параметры приложения",
  },
  {
    id: "help",
    label: "Центр помощи",
    icon: CircleHelp,
    description: "Сведения о XEON HUB и горячие клавиши",
  },
];