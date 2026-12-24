import { memo } from "react";
import {
  Bell,
  Check,
  Command,
  Download,
  Search,
  Snowflake,
} from "lucide-react";
import type { PerformanceMode } from "../../App";
import {
  sidebarNavItems,
  type SidebarNavItem,
} from "../../config/navigation";
import {
  metricsRefreshIntervals,
  type MetricsRefreshMode,
} from "../../hooks/useSystemMetrics";
import type { PageId } from "../../types";

type TopbarProps = {
  title: string;
  activeSidebarId: SidebarNavItem["id"];
  activePage: PageId;
  notificationsOpen: boolean;
  metricsRefreshMode: MetricsRefreshMode;
  reportExported: boolean;
  snowEnabled: boolean;
  performanceMode: PerformanceMode;
  onSelectNav: (item: SidebarNavItem) => void;
  onToggleSnow: () => void;
  onRefreshModeChange: (mode: MetricsRefreshMode) => void;
  onExportReport: () => void;
  onSearchClick: () => void;
  onNotificationsToggle: () => void;
};

const refreshButtons: { mode: MetricsRefreshMode; label: string }[] = [
  { mode: "maximum", label: `${metricsRefreshIntervals.maximum}` },
  { mode: "fast", label: `${metricsRefreshIntervals.fast}` },
  { mode: "standard", label: `${metricsRefreshIntervals.standard}` },
  { mode: "economy", label: `${metricsRefreshIntervals.economy}` },
];

const primaryNavPages = new Set<PageId>([
  "dashboard",
  "monitoring",
  "settings",
]);

function TopbarComponent({
  activeSidebarId,
  activePage,
  notificationsOpen,
  metricsRefreshMode,
  reportExported,
  snowEnabled,
  performanceMode,
  onSelectNav,
  onToggleSnow,
  onRefreshModeChange,
  onExportReport,
  onSearchClick,
  onNotificationsToggle,
}: TopbarProps) {
  const showActiveNav = primaryNavPages.has(activePage);
  const snowActive = snowEnabled && performanceMode !== "low";

  return (
    <header className="nebula-topbar">
      <div className="nebula-topbar-row">
        {/* Поисковая строка на всю доступную левую часть без наложения хлебных крошек */}
        <button
          type="button"
          className="nebula-search-button rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95"
          onClick={onSearchClick}
          aria-label="Поиск по датчикам, разделам и настройкам"
        >
          <Search size={15} />
          <span>Поиск по датчикам, разделам и настройкам...</span>
          <kbd className="whitespace-nowrap">
            <Command size={10} /> K
          </kbd>
        </button>

        <div className="nebula-topbar-actions">
          <div
            className="bento-interval-group rounded-full"
            role="group"
            aria-label="Интервал обновления датчиков (мс)"
            title="Интервал обновления телеметрии (мс)"
          >
            {refreshButtons.map((item) => {
              const active = metricsRefreshMode === item.mode;
              return (
                <button
                  key={item.mode}
                  type="button"
                  className={`bento-interval-btn rounded-full whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${active ? "is-active" : ""}`}
                  aria-pressed={active}
                  onClick={() => onRefreshModeChange(item.mode)}
                >
                  {item.label} мс
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={`nebula-topbar-icon mhub-snow-toggle rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-90 ${snowActive ? "is-active" : ""} ${performanceMode === "low" ? "is-dimmed" : ""}`}
            onClick={onToggleSnow}
            title={
              performanceMode === "low"
                ? "Снежинки отключены в профиле Low"
                : snowEnabled
                  ? "Выключить резные кристаллы снежинок"
                  : "Включить падающие кристаллы снежинок"
            }
            aria-label="Сезонный эффект: кристаллы снежинок"
            aria-pressed={snowActive}
          >
            <Snowflake size={17} />
          </button>

          <button
            type="button"
            className={`nebula-topbar-icon rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-90 ${notificationsOpen ? "is-active" : ""}`}
            onClick={onNotificationsToggle}
            title="Системные события"
            aria-label="Уведомления"
            aria-pressed={notificationsOpen}
          >
            <Bell size={17} />
            <i />
          </button>

          {/* Чистая стеклянная монохромная кнопка отчета без фиолетовых полос */}
          <button
            type="button"
            className="bento-report-btn rounded-full whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-95"
            onClick={onExportReport}
            title="Экспорт снимка телеметрии в JSON"
          >
            {reportExported ? <Check size={15} /> : <Download size={15} />}
            <span>{reportExported ? "Сохранено" : "Отчёт"}</span>
          </button>
        </div>
      </div>

      <nav
        className="mhub-pill-nav"
        aria-label="Капсульная навигация BANNIXZ HUB"
      >
        {sidebarNavItems.map((item) => {
          const Icon = item.icon;
          const selected = showActiveNav && activeSidebarId === item.id;

          return (
            <button
              key={item.id}
              type="button"
              className={`mhub-pill-link rounded-full whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-95 ${selected ? "is-active" : ""}`}
              onClick={() => onSelectNav(item)}
              aria-current={selected ? "page" : undefined}
              title={item.description}
            >
              <Icon size={15} strokeWidth={2} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}

export const Topbar = memo(TopbarComponent);