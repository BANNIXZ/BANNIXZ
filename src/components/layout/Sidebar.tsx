import { memo } from "react";
import { motion } from "framer-motion";
import {
  ChevronDown,
  CircleHelp,
  Command,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  Zap,
} from "lucide-react";
import { navigation } from "../../config/navigation";
import { APP_VERSION, APP_CODENAME } from "../../config/releases";
import type { PageId } from "../../types";

type SidebarProps = {
  activePage: PageId;
  sidebarCompact: boolean;
  onToggleCompact: () => void;
  onNavigate: (page: PageId) => void;
};

function SidebarComponent({ activePage, sidebarCompact, onToggleCompact, onNavigate }: SidebarProps) {
  return (
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <span>X</span>
          </div>

          <div className="brand-name">
            <strong>
              XEON<span> HUB</span>
            </strong>
            <small>ЦЕНТР УПРАВЛЕНИЯ</small>
          </div>

          <button
            className="sidebar-collapse"
            onClick={() => onToggleCompact()}
            title={sidebarCompact ? "Развернуть меню" : "Свернуть меню"}
            aria-label={sidebarCompact ? "Развернуть меню" : "Свернуть меню"}
          >
            {sidebarCompact ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </button>
        </div>

        <button
          className="workspace-switch"
          onClick={() => onNavigate("dashboard")}
        >
          <div className="workspace-icon">
            <Command size={17} />
          </div>
          <div className="workspace-text">
            <strong>Личное пространство</strong>
            <span>Рабочая область</span>
          </div>
          <ChevronDown size={14} className="muted-icon" />
        </button>

        <nav className="navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.title}>
              <div className="nav-label">{group.title}</div>

              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    className={`nav-item ${
                      activePage === item.id ? "active" : ""
                    }`}
                    onClick={() => onNavigate(item.id)}
                    title={sidebarCompact ? item.label : undefined}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    <span>{item.label}</span>

                    {activePage === item.id && (
                      <motion.div
                        layoutId="nav-indicator"
                        className="nav-indicator"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <div className="promo-topline">
              <span className="promo-icon">
                <Zap size={16} />
              </span>
              <span>ВЕРСИЯ {APP_VERSION}</span>
            </div>

            <strong>
              {APP_CODENAME}.
              <br />
              Твой компьютер. Твои правила.
            </strong>

            <p>
              XEON HUB постепенно становится центром управления системой.
            </p>

            <div className="promo-progress">
              <span />
            </div>

            <small>ЭТАП МОНИТОРИНГА</small>
          </div>

          <button
            className={`nav-item ${
              activePage === "settings" ? "active" : ""
            }`}
            onClick={() => onNavigate("settings")}
            title={sidebarCompact ? "Настройки" : undefined}
          >
            <Settings2 size={18} />
            <span>Настройки</span>
          </button>

          <button
            className={`nav-item ${
              activePage === "help" ? "active" : ""
            }`}
            onClick={() => onNavigate("help")}
            title={sidebarCompact ? "Помощь" : undefined}
          >
            <CircleHelp size={18} />
            <span>Помощь</span>
          </button>

          <div className="profile">
            <div className="profile-avatar">X</div>
            <div className="profile-info">
              <strong>Локальный профиль</strong>
              <span>Пользователь</span>
            </div>
            <div className="profile-status" />
          </div>
        </div>
      </aside>
  );
}
export const Sidebar = memo(SidebarComponent);
