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
  searchOpen, searchQuery, searchResults, notificationsOpen,
  onQueryChange, onSearchKeyDown, onNavigate, onCloseSearch,
}: Props) {
  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div className="nebula-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onCloseSearch(); }}>
          <motion.section className="nebula-command-dialog" role="dialog" aria-modal="true" aria-label="Быстрый поиск XEON HUB"
            initial={{ opacity: 0, y: -10, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: .99 }} transition={{ duration: .14 }}>
            <div className="nebula-command-head">
              <span className="nebula-command-mark"><Command size={18} /></span>
              <div><strong>Быстрый поиск</strong><small>ПЕРЕХОД ПО РАЗДЕЛАМ И КОМПОНЕНТАМ</small></div>
              <button type="button" className="nebula-close-button" onClick={onCloseSearch} aria-label="Закрыть"><X size={17} /></button>
            </div>
            <label className="nebula-command-input"><Search size={18} /><input autoFocus value={searchQuery}
              onChange={(event) => onQueryChange(event.target.value)} onKeyDown={onSearchKeyDown}
              placeholder="Что нужно открыть?" /><kbd>ESC</kbd></label>
            <div className="nebula-command-meta"><span>ДОСТУПНЫЕ РАЗДЕЛЫ</span><span>{searchResults.length.toString().padStart(2, "0")} РЕЗУЛЬТАТОВ</span></div>
            <div className="nebula-command-list">
              {searchResults.length ? searchResults.map((item, index) => {
                const Icon = item.icon;
                return <button type="button" className="nebula-command-result" key={item.id} onClick={() => onNavigate(item.id)}>
                  <span className="nebula-command-result-icon"><Icon size={17} /></span>
                  <span><strong>{item.label}</strong><small>{item.description}</small></span>
                  <kbd>{index < 9 ? `0${index + 1}` : "↵"}</kbd><ArrowUpRight size={15} />
                </button>;
              }) : <div className="nebula-command-empty"><Search size={23} /><strong>Ничего не найдено</strong><small>Измени запрос или попробуй другое название.</small></div>}
            </div>
            <div className="nebula-command-foot"><span><kbd>ENTER</kbd> открыть первый результат</span><span><kbd>CTRL K</kbd> быстрый поиск</span></div>
          </motion.section>
        </motion.div>
      )}
      {notificationsOpen && (
        <motion.aside className="nebula-notification-panel" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .13 }} aria-label="Уведомления">
          <div className="nebula-notification-head"><span><Bell size={17} /></span><div><strong>Системные события</strong><small>ЦЕНТР УВЕДОМЛЕНИЙ</small></div><b>00</b></div>
          <div className="nebula-notification-empty"><span><ShieldCheck size={25} /></span><strong>Пока всё спокойно</strong><p>Здесь появятся предупреждения оборудования, системные сообщения и события модулей XEON HUB.</p></div>
          <div className="nebula-notification-foot">ЛОКАЛЬНАЯ СЕССИЯ · XEON HUB V3.0</div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export const SearchAndNotifications = memo(SearchAndNotificationsComponent);
