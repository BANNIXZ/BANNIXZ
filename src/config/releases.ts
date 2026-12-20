export type ReleaseStatus = "released" | "in-development" | "planned";

export type ReleaseEntry = {
  version: string;
  date: string;
  status: ReleaseStatus;
  summary: string;
  highlights: string[];
  patches?: ReleaseEntry[];
};

export const APP_VERSION = "3.0";

export const releases: ReleaseEntry[] = [
  {
    version: "3.0",
    date: "В разработке",
    status: "in-development",
    summary: "Полностью новый интерфейс XEON HUB с сохранением существующих системных функций.",
    highlights: [
      "Новая визуальная система и структура основных экранов",
      "Переработанные навигация, карточки и панели",
      "Новая типографика и более понятные тексты",
      "Облегчённые эффекты и более стабильный отклик интерфейса"
    ]
  },
  {
    version: "2.1",
    date: "03.12.2026",
    status: "released",
    summary: "Базовый мониторинг оборудования и системное ядро XEON HUB.",
    highlights: [
      "Сбор CPU, RAM, дисков и сетевой статистики",
      "Поддержка доступных температурных датчиков",
      "Интервалы обновления: 500, 700, 1000 и 1500 мс",
      "Темы, акцентные цвета, шрифты и масштаб интерфейса"
    ],
    patches: [
      {
        version: "2.1.1",
        date: "04.12.2026",
        status: "released",
        summary: "Улучшения стабильности, стартовый экран и профили производительности.",
        highlights: [
          "Добавлен экран приветствия при запуске",
          "Добавлены профили Ultra, High, Balanced и Low",
          "Упрощены переходы и сокращены эффекты в лёгких режимах",
          "Улучшена диагностика температурных датчиков"
        ]
      }
    ]
  },
  {
    version: "2.0",
    date: "Базовый этап",
    status: "released",
    summary: "Переход XEON HUB на настольную архитектуру Tauri и модульную структуру.",
    highlights: [
      "Навигация и главная панель",
      "Начальная система оформления",
      "Основа мониторинга и системных инструментов"
    ]
  }
];
