import { memo } from "react";
import {
  Activity,
  CircleHelp,
  Command,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
} from "lucide-react";
import { navigation } from "../../config/navigation";
import { APP_VERSION } from "../../config/releases";
import type { PageId } from "../../types";

type SidebarProps = {
  activePage: PageId;
  sidebarCompact: boolean;
  onToggleCompact: () => void;
  onNavigate: (page: PageId) => void;
};

function SidebarComponent({
  activePage,
  sidebarCompact,
  onToggleCompact,
  onNavigate,
}: SidebarProps) {
  return (
    <aside className={`v3-sidebar ${sidebarCompact ? "is-compact" : ""}`} aria-label="Главная навигация">
      <div className="v3-brand-row">
        <button className="v3-brand" type="button" onClick={() => onNavigate("dashboard")} aria-label="XEON HUB — главная">
          <span className="v3-brand-mark">X</span>
          {!sidebarCompact && (
            <span className="v3-brand-copy">
              <strong>XEON HUB</strong>
              <small>CONTROL CENTER</small>
            </span>
          )}
        </button>
        <button
          className="v3-sidebar-toggle"
          type="button"
          onClick={onToggleCompact}
          title={sidebarCompact ? "Развернуть панель" : "Свернуть панель"}
          aria-label={sidebarCompact ? "Развернуть панель" : "Свернуть панель"}
        >
          {sidebarCompact ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>

      <button className="v3-machine-switch" type="button" onClick={() => onNavigate("dashboard")}>
        <span className="v3-machine-icon"><Command size={17} /></span>
        {!sidebarCompact && (
          <span className="v3-machine-copy">
            <strong>Этот компьютер</strong>
            <small>Локальная система</small>
          </span>
        )}
        {!sidebarCompact && <span className="v3-machine-state"><i /> LOCAL</span>}
      </button>

      <nav className="v3-navigation">
        {navigation.map((group) => (
          <div className="v3-nav-group" key={group.title}>
            {!sidebarCompact && <div className="v3-nav-label">{group.title}</div>}
            {group.items.map((item) => {
              const Icon = item.icon;
              const selected = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`v3-nav-item ${selected ? "is-active" : ""}`}
                  onClick={() => onNavigate(item.id)}
                  title={sidebarCompact ? item.label : undefined}
                  aria-current={selected ? "page" : undefined}
                >
                  <span className="v3-nav-icon"><Icon size={18} strokeWidth={1.8} /></span>
                  {!sidebarCompact && <span className="v3-nav-text">{item.label}</span>}
                  {!sidebarCompact && selected && <span className="v3-nav-current" />}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="v3-sidebar-bottom">
        <div className="v3-sidebar-separator" />
        <button
          type="button"
          className={`v3-nav-item ${activePage === "settings" ? "is-active" : ""}`}
          onClick={() => onNavigate("settings")}
          title={sidebarCompact ? "Настройки" : undefined}
          aria-current={activePage === "settings" ? "page" : undefined}
        >
          <span className="v3-nav-icon"><Settings2 size={18} /></span>
          {!sidebarCompact && <span className="v3-nav-text">Настройки</span>}
        </button>
        <button
          type="button"
          className={`v3-nav-item ${activePage === "help" ? "is-active" : ""}`}
          onClick={() => onNavigate("help")}
          title={sidebarCompact ? "Помощь" : undefined}
          aria-current={activePage === "help" ? "page" : undefined}
        >
          <span className="v3-nav-icon"><CircleHelp size={18} /></span>
          {!sidebarCompact && <span className="v3-nav-text">Помощь</span>}
        </button>
        {!sidebarCompact && (
          <div className="v3-sidebar-footer">
            <span className="v3-footer-orb"><Activity size={14} /></span>
            <span><strong>XEON CORE</strong><small>V{APP_VERSION} · DESKTOP</small></span>
            <i />
          </div>
        )}
      </div>
    </aside>
  );
}

export const Sidebar = memo(SidebarComponent);
