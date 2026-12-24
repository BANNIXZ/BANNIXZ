import { memo } from "react";
import {
  Activity,
  CircleHelp,
  FolderOpen,
  Gamepad2,
  History,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Sparkles,
  Volume2,
  WandSparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SidebarNavItem } from "../../config/navigation";
import type { PerformanceMode } from "../../App";
import type { PageId } from "../../types";

type SidebarProps = {
  activeSidebarId: SidebarNavItem["id"];
  activePage: PageId;
  sidebarCompact: boolean;
  performanceMode: PerformanceMode;
  onToggleCompact: () => void;
  onSelectNav: (item: SidebarNavItem) => void;
  onNavigate: (page: PageId) => void;
};

type MenuEntry = {
  page: PageId;
  label: string;
  description: string;
  icon: LucideIcon;
};

const mainMenu: MenuEntry[] = [
  {
    page: "dashboard",
    label: "Главная",
    description: "Общий обзор системы и ключевых показателей",
    icon: Home,
  },
  {
    page: "monitoring",
    label: "Мониторинг",
    description: "CPU, GPU, RAM, плата, диски и сеть в одном разделе",
    icon: Activity,
  },
  {
    page: "settings",
    label: "Настройки",
    description: "Темы, акценты, анимации и частота опроса",
    icon: Settings,
  },
];

const moduleMenu: MenuEntry[] = [
  {
    page: "gaming",
    label: "Игровой центр",
    description: "Библиотека игр, оверлей и пресеты GPU",
    icon: Gamepad2,
  },
  {
    page: "ai",
    label: "ИИ-помощник",
    description: "Локальные подсказки и оптимизация",
    icon: Sparkles,
  },
  {
    page: "audio",
    label: "Звук / Аудио",
    description: "Устройства вывода, микрофоны и эквалайзер",
    icon: Volume2,
  },
  {
    page: "files",
    label: "Файловый центр",
    description: "Анализ дисков и поиск тяжёлых файлов",
    icon: FolderOpen,
  },
  {
    page: "automation",
    label: "Автоматизация",
    description: "Сценарии, очистка и фоновые триггеры",
    icon: WandSparkles,
  },
  {
    page: "windows",
    label: "Инструменты Windows",
    description: "Службы, автозагрузка и диагностика",
    icon: ShieldCheck,
  },
];

const systemMenu: MenuEntry[] = [
  {
    page: "updates",
    label: "Журнал обновлений",
    description: "История версий и список изменений",
    icon: History,
  },
  {
    page: "help",
    label: "Помощь",
    description: "Горячие клавиши и справка",
    icon: CircleHelp,
  },
];

function SidebarComponent({
  activePage,
  sidebarCompact,
  onToggleCompact,
  onNavigate,
}: SidebarProps) {
  const renderGroup = (title: string, items: MenuEntry[]) => (
    <section className="nebula-nav-group">
      {!sidebarCompact && <div className="nebula-nav-heading">{title}</div>}

      {items.map((item) => {
        const Icon = item.icon;
        const selected = activePage === item.page;

        return (
          <button
            key={item.page}
            type="button"
            className={`nebula-nav-item rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-95 ${selected ? "is-active" : ""}`}
            onClick={() => onNavigate(item.page)}
            title={sidebarCompact ? item.label : item.description}
            aria-current={selected ? "page" : undefined}
          >
            <span className="nebula-nav-icon">
              <Icon size={18} strokeWidth={1.9} />
            </span>
            {!sidebarCompact && (
              <span className="nebula-nav-label">{item.label}</span>
            )}
            {!sidebarCompact && selected && (
              <span className="nebula-nav-active-dot" />
            )}
          </button>
        );
      })}
    </section>
  );

  return (
    <aside
      className={`nebula-sidebar ${sidebarCompact ? "is-compact" : ""}`}
      aria-label="Главная навигация"
    >
      <div className="nebula-brand-row">
        <button
          className="nebula-brand"
          type="button"
          onClick={() => onNavigate("dashboard")}
          aria-label="BANNIXZ HUB — Главная"
        >
          <span className="bannixz-brand-squircle">
            <svg
              className="bannixz-brand-svg"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M10 7.5H18C20.4853 7.5 22.5 9.51472 22.5 12C22.5 13.5684 21.6963 14.9491 20.478 15.75C21.9961 16.5492 23 18.1566 23 20C23 22.4853 20.9853 24.5 18.5 24.5H10V7.5ZM13.5 10.5V14.5H17.5C18.8807 14.5 20 13.3807 20 12C20 10.6193 18.8807 10.5 17.5 10.5H13.5ZM13.5 17.5V21.5H18C19.3807 21.5 20.5 20.3807 20.5 19C20.5 17.6193 19.3807 17.5 18 17.5H13.5Z"
                fill="currentColor"
              />
            </svg>
          </span>
          {!sidebarCompact && (
            <span className="nebula-brand-copy">
              <strong>
                BANNIXZ <em>HUB</em>
              </strong>
              <small>SYSTEM CONTROL</small>
            </span>
          )}
        </button>

        <button
          className="nebula-sidebar-toggle rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90"
          type="button"
          onClick={onToggleCompact}
          aria-label={sidebarCompact ? "Развернуть меню" : "Свернуть меню"}
          title={sidebarCompact ? "Развернуть меню" : "Свернуть меню"}
        >
          {sidebarCompact ? (
            <PanelLeftOpen size={17} />
          ) : (
            <PanelLeftClose size={17} />
          )}
        </button>
      </div>

      <nav className="nebula-navigation" aria-label="Разделы">
        {renderGroup("Навигация", mainMenu)}
        {renderGroup("Модули", moduleMenu)}
        {renderGroup("Система", systemMenu)}
      </nav>

      <div className="bxz-sidebar-version" aria-label="Версия приложения">
        {sidebarCompact ? (
          <span>3.0</span>
        ) : (
          <>
            <span>UI Redesign</span>
            <strong>V3.0.0</strong>
          </>
        )}
      </div>
    </aside>
  );
}

export const Sidebar = memo(SidebarComponent);