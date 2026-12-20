import { memo } from "react";
import { Bell, ChevronRight, Search, ShieldCheck } from "lucide-react";
import { APP_VERSION } from "../../config/releases";

type TopbarProps = {
  title: string;
  notificationsOpen: boolean;
  onSearchClick: () => void;
  onNotificationsToggle: () => void;
};

function TopbarComponent({
  title,
  notificationsOpen,
  onSearchClick,
  onNotificationsToggle,
}: TopbarProps) {
  return (
    <header className="v3-topbar">
      <div className="v3-topbar-context">
        <div className="v3-topbar-crumb">
          <span>WORKSPACE</span>
          <ChevronRight size={13} />
          <strong>{title}</strong>
        </div>
        <div className="v3-topbar-subline">ЛОКАЛЬНЫЙ РЕЖИМ <i /> ДАННЫЕ НЕ ПОКИДАЮТ УСТРОЙСТВО</div>
      </div>

      <div className="v3-topbar-actions">
        <button type="button" className="v3-search-trigger" onClick={onSearchClick}>
          <Search size={16} />
          <span>Поиск по разделам</span>
          <kbd>CTRL K</kbd>
        </button>
        <button
          type="button"
          className={`v3-header-icon ${notificationsOpen ? "is-active" : ""}`}
          onClick={onNotificationsToggle}
          title="Уведомления"
          aria-label="Уведомления"
          aria-pressed={notificationsOpen}
        >
          <Bell size={17} />
          <i className="v3-header-indicator" />
        </button>
        <div className="v3-header-divider" />
        <div className="v3-trust-status">
          <span><ShieldCheck size={14} /></span>
          <div><strong>LOCAL</strong><small>V{APP_VERSION}</small></div>
        </div>
      </div>
    </header>
  );
}

export const Topbar = memo(TopbarComponent);
