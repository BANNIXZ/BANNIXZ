import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Bell, Search, X } from "lucide-react";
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

function SearchAndNotificationsComponent({ searchOpen, searchQuery, searchResults, notificationsOpen, onQueryChange, onSearchKeyDown, onNavigate, onCloseSearch }: Props) {
  return (
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              className="search-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  onCloseSearch();
                }
              }}
            >
              <motion.div
                className="search-dialog"
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
              >
                <div className="search-input-wrap">
                  <Search size={20} />
                  <input
                    autoFocus
                    value={searchQuery}
                    onChange={(event) => onQueryChange(event.target.value)}
                    onKeyDown={onSearchKeyDown}
                    placeholder="Найти раздел или инструмент..."
                  />
                  <button
                    onClick={() => onCloseSearch()}
                    aria-label="Закрыть поиск"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="search-results-label">РАЗДЕЛЫ XEON HUB</div>

                <div className="search-results">
                  {searchResults.length > 0 ? (
                    searchResults.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          className="search-result"
                          onClick={() => onNavigate(item.id)}
                        >
                          <span className="search-result-icon">
                            <Icon size={18} />
                          </span>
                          <span>
                            <strong>{item.label}</strong>
                            <small>{item.description}</small>
                          </span>
                          <ArrowUpRight size={16} />
                        </button>
                      );
                    })
                  ) : (
                    <div className="search-empty">
                      Ничего не найдено. Попробуй другое название.
                    </div>
                  )}
                </div>

                <div className="search-hint">
                  <span>
                    <kbd>ESC</kbd> закрыть
                  </span>
                  <span>
                    <kbd>ENTER</kbd> открыть первый результат
                  </span>
                </div>
              </motion.div>
            </motion.div>
          )}

          {notificationsOpen && (
            <motion.div
              className="notification-panel"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <div className="notification-heading">
                <strong>Уведомления</strong>
                <span>СЕЙЧАС</span>
              </div>

              <div className="notification-empty-icon">
                <Bell size={20} />
              </div>

              <strong className="notification-empty-title">
                Пока всё тихо
              </strong>

              <p>
                Здесь появятся системные события, предупреждения и сообщения
                модулей.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
  );
}
export const SearchAndNotifications = memo(SearchAndNotificationsComponent);
