
import {
  Cpu,
  Database,
  FolderOpen,
  Gamepad2,
  HardDrive,
  MemoryStick,
  Monitor,
  Network,
  Server,
  Settings2,
  Sparkles,
  Terminal,
  WandSparkles,
  Zap,
} from "lucide-react";

export const systemCards = [
  {
    name: "Процессор",
    short: "CPU",
    icon: Cpu,
    detail: "Ожидает подключения датчиков",
  },
  {
    name: "Материнская плата",
    short: "BOARD",
    icon: Server,
    detail: "Ожидает подключения датчиков",
  },
  {
    name: "Видеокарта",
    short: "GPU",
    icon: Monitor,
    detail: "Ожидает подключения датчиков",
  },
  {
    name: "Оперативная память",
    short: "RAM",
    icon: MemoryStick,
    detail: "Системный модуль не подключён",
  },
  {
    name: "Накопители",
    short: "DISK",
    icon: HardDrive,
    detail: "Системный модуль не подключён",
  },
  {
    name: "Сеть",
    short: "NET",
    icon: Network,
    detail: "Ожидает подключения сетевого адаптера",
  },
];

export const quickModules = [
  {
    id: "gaming" as const,
    name: "Игровой центр",
    desc: "Игры и игровые профили",
    icon: Gamepad2,
    color: "violet",
    state: "В разработке",
  },
  {
    id: "ai" as const,
    name: "AI-помощник",
    desc: "Персональный интеллектуальный помощник",
    icon: Sparkles,
    color: "blue",
    state: "В разработке",
  },
  {
    id: "files" as const,
    name: "Файловый центр",
    desc: "Файлы и хранилища",
    icon: FolderOpen,
    color: "orange",
    state: "В разработке",
  },
  {
    id: "automation" as const,
    name: "Автоматизация",
    desc: "Сценарии и задачи",
    icon: WandSparkles,
    color: "green",
    state: "В разработке",
  },
];

export const windowsTools = [
  {
    title: "Очистка системы",
    description: "Временные файлы, кэш и освобождение места",
    icon: Database,
    status: "СКОРО",
  },
  {
    title: "Автозагрузка",
    description: "Управление программами при запуске Windows",
    icon: Zap,
    status: "В РАЗРАБОТКЕ",
  },
  {
    title: "Службы Windows",
    description: "Просмотр и управление системными службами",
    icon: Settings2,
    status: "СКОРО",
  },
  {
    title: "Реестр и твики",
    description: "Настройки и оптимизация операционной системы",
    icon: Terminal,
    status: "В РАЗРАБОТКЕ",
  },
];
