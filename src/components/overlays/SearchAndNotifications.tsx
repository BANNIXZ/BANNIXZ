import { memo, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bell,
  Command,
  Cpu,
  Gauge,
  HardDrive,
  MemoryStick,
  Monitor,
  Network,
  Palette,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { KeyboardEvent } from "react";
import type { LucideIcon } from "lucide-react";
import type { MonitoringSectionKey } from "../../config/navigation";
import type { NavItem, PageId } from "../../types";

type QuickTarget = {
  id: string;
  label: string;
  description: string;
  page: PageId;
  section?: MonitoringSectionKey;
  scrollTargetId?: string;
  icon: LucideIcon;
};

const quickTargets: QuickTarget[] = [
  {
    id: "sensor-cpu",
    label: "Датчики CPU",
    description: "Загрузка, температуры ядер, частоты и питание процессора",
    page: "monitoring",
    section: "CPU",
    icon: Cpu,
  },
  {
    id: "sensor-gpu",
    label: "Датчики GPU",
    description: "Видеокарта, температура, видеопамять и частоты NVIDIA",
    page: "monitoring",
    section: "GPU",
    icon: Monitor,
  },
  {
    id: "sensor-ram",
    label: "Оперативная память (RAM)",
    description: "Занятый и доступный объём памяти системы",
    page: "monitoring",
    section: "RAM",
    icon: MemoryStick,
  },
  {
    id: "sensor-disk",
    label: "Накопители и SMART",
    description: "Свободное место, скорости чтения и записи, температуры дисков",
    page: "monitoring",
    section: "DISK",
    icon: HardDrive,
  },
  {
    id: "sensor-net",
    label: "Сетевые адаптеры",
    description: "Текущая скорость приёма, отдачи и суммарный трафик",
    page: "monitoring",
    section: "NET",
    icon: Network,
  },
  {
    id: "sensor-board",
    label: "Материнская плата и вентиляторы",
    description: "Датчики платы, скорости оборотов вентиляторов и напряжения",
    page: "monitoring",
    section: "BOARD",
    icon: Server,
  },
  {
    id: "setting-appearance",
    label: "Темы и акцентный цвет",
    description: "Настройка оформления, светлой темы и цвета акцента",
    page: "settings",
    scrollTargetId: "settings-appearance",
    icon: Palette,
  },
  {
    id: "setting-graphics",
    label: "Профили графики (Ultra / High / Balanced / Low)",
    description: "Управление размытием стекла, тенями и анимациями",
    page: "settings",
    scrollTargetId: "settings-graphics",
    icon: Gauge,
  },
  {
    id: "setting-monitoring",
    label: "Интервал опроса датчиков",
    description: "Частота обновления метрик: 500, 700, 1000 или 1500 мс",
    page: "settings",
    scrollTargetId: "settings-monitoring",
    icon: SlidersHorizontal,
  },
];

type Props = {
  searchOpen: boolean;
  searchQuery: string;
  searchResults: NavItem[];
  notificationsOpen: boolean;
  onQueryChange: (value: string) => void;
  onSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onNavigate: (page: PageId, section?: MonitoringSectionKey) => void;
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
  const matchedTargets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return quickTargets.slice(0, 5);
    }
    return quickTargets.filter((item) =>
      `${item.label} ${item.description}`.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  const totalMatches = searchResults.length + matchedTargets.length;

  const handleSelectTarget = (target: QuickTarget) => {
    onNavigate(target.page, target.section);
    if (target.scrollTargetId) {
      window.setTimeout(() => {
        const element = document.getElementById(target.scrollTargetId!);
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 60);
    }
  };

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          className="nebula-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onCloseSearch();
          }}
        >
          <motion.section
            className="nebula-command-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Быстрый поиск BANNIXZ HUB"
            initial={{ opacity: 0, y: -10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.14 }}
          >
            <div className="nebula-command-head">
              <span className="nebula-command-mark">
                <Command size={18} />
              </span>
              <div>
                <strong>Быстрый поиск</strong>
                <small>Датчики, настройки и разделы приложения</small>
              </div>
              <button
                type="button"
                className="nebula-close-button"
                onClick={onCloseSearch}
                aria-label="Закрыть"
              >
                <X size={17} />
              </button>
            </div>

            <label className="nebula-command-input">
              <Search size={18} />
              <input
                autoFocus
                value={searchQuery}
                onChange={(event) => onQueryChange(event.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder="Введите датчик, параметр или раздел..."
              />
              <kbd>ESC</kbd>
            </label>

            <div className="nebula-command-meta">
              <span>Найдено совпадений</span>
              <span>{totalMatches}</span>
            </div>

            <div className="nebula-command-list">
              {matchedTargets.map((target) => {
                const Icon = target.icon;
                return (
                  <button
                    type="button"
                    className="nebula-command-result"
                    key={target.id}
                    onClick={() => handleSelectTarget(target)}
                  >
                    <span className="nebula-command-result-icon">
                      <Icon size={17} />
                    </span>
                    <span>
                      <strong>{target.label}</strong>
                      <small>{target.description}</small>
                    </span>
                    <ArrowUpRight size={15} />
                  </button>
                );
              })}

              {searchResults.map((item, index) => {
                const Icon = item.icon;
                return (
                  <button
                    type="button"
                    className="nebula-command-result"
                    key={item.id}
                    onClick={() => onNavigate(item.id)}
                  >
                    <span className="nebula-command-result-icon">
                      <Icon size={17} />
                    </span>
                    <span>
                      <strong>{item.label}</strong>
                      <small>{item.description}</small>
                    </span>
                    <kbd>{index < 9 ? `0${index + 1}` : "↵"}</kbd>
                    <ArrowUpRight size={15} />
                  </button>
                );
              })}

              {totalMatches === 0 && (
                <div className="nebula-command-empty">
                  <Search size={23} />
                  <strong>Ничего не найдено</strong>
                  <small>Измените запрос или попробуйте другое название.</small>
                </div>
              )}
            </div>

            <div className="nebula-command-foot">
              <span>
                <kbd>ENTER</kbd> открыть первый раздел
              </span>
              <span>
                <kbd>CTRL K</kbd> поиск
              </span>
            </div>
          </motion.section>
        </motion.div>
      )}

      {notificationsOpen && (
        <motion.aside
          className="nebula-notification-panel"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.13 }}
          aria-label="Уведомления"
        >
          <div className="nebula-notification-head">
            <span>
              <Bell size={17} />
            </span>
            <div>
              <strong>Системные события</strong>
              <small>Центр уведомлений</small>
            </div>
            <b>0</b>
          </div>

          <div className="nebula-notification-empty">
            <span>
              <ShieldCheck size={24} />
            </span>
            <strong>Пока всё спокойно</strong>
            <p>
              Здесь появятся предупреждения оборудования, системные сообщения и события модулей BANNIXZ HUB.
            </p>
          </div>

          <div className="nebula-notification-foot">
            Локальная сессия · BANNIXZ HUB v3.0
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export const SearchAndNotifications = memo(SearchAndNotificationsComponent);