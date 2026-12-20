import { memo } from "react";
import { Bell, ChevronRight, Search } from "lucide-react";
import { APP_VERSION } from "../../config/releases";

type TopbarProps = {
  title: string;
  notificationsOpen: boolean;
  onSearchClick: () => void;
  onNotificationsToggle: () => void;
};

function TopbarComponent({ title, notificationsOpen, onSearchClick, onNotificationsToggle }: TopbarProps) {
  return (
        <header className="topbar">
          <div className="breadcrumbs">
            <span>XEON HUB</span>
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </div>

          <div className="topbar-actions">
            <button
              className="command-search"
              onClick={onSearchClick}
            >
              <Search size={16} />
              <span>Быстрый поиск</span>
              <kbd>CTRL K</kbd>
            </button>

            <button
              className={`icon-button ${
                notificationsOpen ? "selected" : ""
              }`}
              onClick={onNotificationsToggle}
              title="Уведомления"
              aria-label="Уведомления"
            >
              <Bell size={18} />
              <i className="notification-dot" />
            </button>

            <div className="topbar-divider" />

            <div className="build-pill">
              <span />
              V{APP_VERSION}
            </div>
          </div>
        </header>
  );
}
export const Topbar = memo(TopbarComponent);
