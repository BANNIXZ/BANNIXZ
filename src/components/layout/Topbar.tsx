import { memo } from "react";
import { Bell, ChevronRight, Command, Search, ShieldCheck, Sparkles } from "lucide-react";
import { APP_VERSION } from "../../config/releases";

type TopbarProps = {
  title: string;
  notificationsOpen: boolean;
  onSearchClick: () => void;
  onNotificationsToggle: () => void;
};

function TopbarComponent({ title, notificationsOpen, onSearchClick, onNotificationsToggle }: TopbarProps) {
  return (
    <header className="nebula-topbar">
      <div className="nebula-breadcrumbs">
        <span>XEON HUB</span><ChevronRight size={14} /><strong>{title}</strong>
      </div>
      <div className="nebula-topbar-actions">
        <button type="button" className="nebula-search-button" onClick={onSearchClick}>
          <Search size={17} /><span>Поиск по разделам и компонентам...</span><kbd><Command size={10} /> K</kbd>
        </button>
        <button type="button" className={`nebula-topbar-icon ${notificationsOpen ? "is-active" : ""}`} onClick={onNotificationsToggle} title="Уведомления" aria-label="Уведомления" aria-pressed={notificationsOpen}>
          <Bell size={18} /><i />
        </button>
        <span className="nebula-topbar-divider" />
        <div className="nebula-version-pill"><span><ShieldCheck size={14} /></span><div><strong>LOCAL</strong><small>V{APP_VERSION}</small></div></div>
      </div>
    </header>
  );
}

export const Topbar = memo(TopbarComponent);
