import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Bell, Search, X, Command, ShieldCheck } from "lucide-react";
import type { KeyboardEvent } from "react";
import type { NavItem, PageId } from "../../types";

type Props = {
  searchOpen: boolean;
  searchQuery: string;
  searchResults: NavItem[];
  notificationsOpen: boolean;
  onQueryChange: (value: string) => void;
  onSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onNavigate: (page: PageId) => void;
  onCloseSearch: () => void;
};

function SearchAndNotificationsComponent({
  searchOpen,
  searchQuery,
  searchResults,
  notificationsOpen,
  onQueryChange,
  onSearchKeyDown,
  onNavigate,
  onCloseSearch,
}: Props) {
  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          className="v3-overlay-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onCloseSearch();
          }}
        >
          <motion.section
            className="v3-command-window"
            role="dialog"
            aria-modal="true"
            aria-label="Быстрый поиск XEON HUB"
            initial={{ opacity: 0, y: -9 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -7 }}
            transition={{ duration: 0.12 }}
          >
            <div className="v3-command-window-top">
              <span className="v3-command-window-icon"><Command size={17} /></span>
              <div><strong>Командная панель</strong><small>ПЕРЕХОД ПО РАЗДЕЛАМ И ИНСТРУМЕНТАМ</small></div>
              <button type="button" className="v3-close-button" onClick={onCloseSearch} aria-label="Закрыть"><X size={17} /></button>
            </div>
            <label className="v3-command-input">
              <Search size={18} />
              <input
                autoFocus
                value={searchQuery}
                onChange={(event) => onQueryChange(event.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder="Что нужно открыть?"
              />
              <kbd>ESC</kbd>
            </label>
            <div className="v3-command-caption"><span>ДОСТУПНЫЕ РАЗДЕЛЫ</span><span>{searchResults.length.toString().padStart(2, "0")} РЕЗУЛЬТАТОВ</span></div>
            <div className="v3-command-results">
              {searchResults.length > 0 ? searchResults.map((item, index) => {
                const Icon = item.icon;
                return (
                  <button type="button" className="v3-command-result" key={item.id} onClick={() => onNavigate(item.id)}>
                    <span className="v3-command-result-icon"><Icon size={17} /></span>
                    <span className="v3-command-result-copy"><strong>{item.label}</strong><small>{item.description}</small></span>
                    <span className="v3-command-result-key">{index < 9 ? `0${index + 1}` : "↵"}</span>
                    <ArrowUpRight size={15} className="v3-command-result-arrow" />
                  </button>
                );
              }) : (
                <div className="v3-command-empty"><Search size={22} /><strong>Ничего не найдено</strong><span>Измени запрос или попробуй другое название.</span></div>
              )}
            </div>
            <div className="v3-command-footer"><span><kbd>ENTER</kbd> открыть первый результат</span><span><kbd>CTRL K</kbd> вызвать поиск</span></div>
          </motion.section>
        </motion.div>
      )}

      {notificationsOpen && (
        <motion.aside
          className="v3-notification-drawer"
          initial={{ opacity: 0, y: -7 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -7 }}
          transition={{ duration: 0.12 }}
          aria-label="Уведомления"
        >
          <div className="v3-notification-header">
            <span className="v3-notification-icon"><Bell size={17} /></span>
            <div><strong>Системные события</strong><small>ЦЕНТР УВЕДОМЛЕНИЙ</small></div>
            <span className="v3-notification-counter">00</span>
          </div>
          <div className="v3-notification-empty">
            <span><ShieldCheck size={24} /></span>
            <strong>Событий пока нет</strong>
            <p>Здесь появятся предупреждения оборудования, системные сообщения и события модулей XEON HUB.</p>
          </div>
          <div className="v3-notification-footer">ЛОКАЛЬНАЯ СЕССИЯ · ОБНОВЛЯЕТСЯ ВМЕСТЕ С ПРИЛОЖЕНИЕМ</div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export const SearchAndNotifications = memo(SearchAndNotificationsComponent);
