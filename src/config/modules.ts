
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
    detail: "Ожидание данных датчиков",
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
    detail: "Данные пока недоступны",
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
    detail: "Ожидание сетевой статистики",
  },
];

export const quickModules = [
  {
    id: "gaming" as const,
    name: "Игровой центр",
    desc: "Библиотека игр и профили производительности",
    icon: Gamepad2,
    color: "violet",
    state: "В разработке",
  },
  {
    id: "ai" as const,
    name: "AI-помощник",
    desc: "Интеллектуальные инструменты XEON HUB",
    icon: Sparkles,
    color: "blue",
    state: "В разработке",
  },
  {
    id: "files" as const,
    name: "Файловый центр",
    desc: "Файлы, накопители и доступное пространство",
    icon: FolderOpen,
    color: "orange",
    state: "В разработке",
  },
  {
    id: "automation" as const,
    name: "Автоматизация",
    desc: "Автоматизация повторяющихся действий",
    icon: WandSparkles,
    color: "green",
    state: "В разработке",
  },
];

export const windowsTools = [
  {
    title: "Очистка системы",
    description: "Проверка временных файлов и освобождение места",
    icon: Database,
    status: "СКОРО",
  },
  {
    title: "Автозагрузка",
    description: "Контроль приложений, запускаемых вместе с Windows",
    icon: Zap,
    status: "В РАЗРАБОТКЕ",
  },
  {
    title: "Службы Windows",
    description: "Список системных служб и параметры запуска",
    icon: Settings2,
    status: "СКОРО",
  },
  {
    title: "Реестр и твики",
    description: "Дополнительные параметры Windows и системные настройки",
    icon: Terminal,
    status: "В РАЗРАБОТКЕ",
  },
];
