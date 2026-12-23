import { memo } from "react";
import {
  Activity, ChevronDown, CircleHelp, Command, Cpu, PanelLeftClose,
  PanelLeftOpen, Settings2,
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

function SidebarComponent({ activePage, sidebarCompact, onToggleCompact, onNavigate }: SidebarProps) {
  return (
    <aside className={`nebula-sidebar ${sidebarCompact ? "is-compact" : ""}`} aria-label="Главная навигация">
      <div className="nebula-brand-row">
        <button className="nebula-brand" type="button" onClick={() => onNavigate("dashboard")} aria-label="XEON HUB — главная">
          <span className="nebula-brand-symbol"><Cpu size={21} strokeWidth={2.1} /><i>X</i></span>
          {!sidebarCompact && <span className="nebula-brand-copy"><strong>XEON <em>HUB</em></strong><small>PERSONAL CONTROL CENTER</small></span>}
        </button>
        <button className="nebula-sidebar-toggle" type="button" onClick={onToggleCompact} aria-label={sidebarCompact ? "Развернуть меню" : "Свернуть меню"} title={sidebarCompact ? "Развернуть меню" : "Свернуть меню"}>
          {sidebarCompact ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>

      <button className="nebula-workspace" type="button" onClick={() => onNavigate("dashboard")}>
        <span className="nebula-workspace-icon"><Command size={18} /></span>
        {!sidebarCompact && <span className="nebula-workspace-copy"><strong>Мой компьютер</strong><small>Локальная рабочая станция</small></span>}
        {!sidebarCompact && <ChevronDown size={14} className="nebula-workspace-chevron" />}
      </button>

      <nav className="nebula-navigation">
        {navigation.map((group) => (
          <section className="nebula-nav-group" key={group.title}>
            {!sidebarCompact && <div className="nebula-nav-heading">{group.title}</div>}
            {group.items.map((item) => {
              const Icon = item.icon;
              const selected = activePage === item.id;
              return (
                <button key={item.id} type="button" className={`nebula-nav-item ${selected ? "is-active" : ""}`}
                  onClick={() => onNavigate(item.id)} title={sidebarCompact ? item.label : undefined}
                  aria-current={selected ? "page" : undefined}>
                  <span className="nebula-nav-icon"><Icon size={18} strokeWidth={1.85} /></span>
                  {!sidebarCompact && <span className="nebula-nav-label">{item.label}</span>}
                  {!sidebarCompact && selected && <span className="nebula-nav-active-dot" />}
                </button>
              );
            })}
          </section>
        ))}
      </nav>

      <div className="nebula-sidebar-bottom">
        <div className="nebula-sidebar-divider" />
        <button type="button" className={`nebula-nav-item ${activePage === "settings" ? "is-active" : ""}`} onClick={() => onNavigate("settings")} title={sidebarCompact ? "Настройки" : undefined} aria-current={activePage === "settings" ? "page" : undefined}>
          <span className="nebula-nav-icon"><Settings2 size={18} /></span>{!sidebarCompact && <span className="nebula-nav-label">Настройки</span>}
        </button>
        <button type="button" className={`nebula-nav-item ${activePage === "help" ? "is-active" : ""}`} onClick={() => onNavigate("help")} title={sidebarCompact ? "Помощь" : undefined} aria-current={activePage === "help" ? "page" : undefined}>
          <span className="nebula-nav-icon"><CircleHelp size={18} /></span>{!sidebarCompact && <span className="nebula-nav-label">Помощь</span>}
        </button>
        {!sidebarCompact && (
          <div className="nebula-profile-card">
            <span className="nebula-profile-avatar"><Activity size={18} /></span>
            <span className="nebula-profile-copy"><strong>Локальный профиль</strong><small>XEON HUB · V{APP_VERSION}</small></span>
            <i />
          </div>
        )}
      </div>
    </aside>
  );
}

export const Sidebar = memo(SidebarComponent);
