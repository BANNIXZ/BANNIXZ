
import { memo } from "react";
import type { CSSProperties } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Command,
  Palette,
  Activity,
  Leaf,
  Zap,
  Gauge,
} from "lucide-react";

import { accents, fonts, themes, textScales } from "../config/appearance";
import type { FontId, ThemeId } from "../types";
import type { MetricsRefreshMode } from "../hooks/useSystemMetrics";
import type { PerformanceMode } from "../App";

type Props = {
  theme: ThemeId;
  setTheme: (value: ThemeId) => void;
  accent: string;
  setAccent: (value: string) => void;
  font: FontId;
  setFont: (value: FontId) => void;
  textScale: string;
  setTextScale: (value: string) => void;
  rainbowAccent: boolean;
  setRainbowAccent: (value: boolean) => void;

  performanceMode: PerformanceMode;
  setPerformanceMode: (value: PerformanceMode) => void;
  metricsRefreshMode: MetricsRefreshMode;
  setMetricsRefreshMode: (value: MetricsRefreshMode) => void;
};

const metricsProfiles = [
  {
    id: "economy",
    name: "Экономичный",
    interval: "1,5 сек",
    milliseconds: "1500 мс",
    description: "Бережный опрос системы",
    Icon: Leaf,
  },
  {
    id: "standard",
    name: "Стандартный",
    interval: "1 сек",
    milliseconds: "1000 мс",
    description: "Оптимальный баланс",
    Icon: Activity,
  },
  {
    id: "fast",
    name: "Быстрый",
    interval: "0,7 сек",
    milliseconds: "700 мс",
    description: "Частое обновление",
    Icon: Zap,
  },
  {
    id: "maximum",
    name: "Максимальный",
    interval: "0,5 сек",
    milliseconds: "500 мс",
    description: "Максимальная частота опроса",
    Icon: Gauge,
  },
] as const;

function SettingsPageComponent(props: Props) {
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    font,
    setFont,
    textScale,
    setTextScale,
    rainbowAccent,
    setRainbowAccent,
    performanceMode,
    setPerformanceMode,
    metricsRefreshMode,
    setMetricsRefreshMode,
  } = props;

  const activeProfile = metricsProfiles.find(
    (profile) => profile.id === metricsRefreshMode
  ) ?? metricsProfiles[1];

  return (
    <div className="settings-page">
      {/* Внешний вид */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-card-icon">
            <Palette size={20} />
          </div>
          <div>
            <h2>Внешний вид</h2>
            <p>
              Настрой атмосферу XEON HUB. Изменения применяются
              сразу и сохраняются автоматически.
            </p>
          </div>
          <span className="settings-live">
            <i />
            АКТИВНО
          </span>
        </div>

        <div className="settings-subheading">
          <strong>Цветовая тема</strong>
          <span>5 ПРЕСЕТОВ</span>
        </div>

        <div className="theme-grid">
          {themes.map((item) => (
            <motion.button
              key={item.id}
              className={`theme-option ${
                theme === item.id ? "selected" : ""
              }`}
              onClick={() => {
                setTheme(item.id);
                setAccent(item.colors[2]);
                setRainbowAccent(false);
              }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.985 }}
            >
              <div className={`theme-preview theme-preview-${item.id}`}>
                <div className="theme-preview-sidebar" />
                <div className="theme-preview-content">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="theme-swatches">
                  {item.colors.map((color) => (
                    <span key={color} style={{ background: color }} />
                  ))}
                </div>
                {theme === item.id && (
                  <span className="theme-check">
                    <Check size={14} />
                  </span>
                )}
              </div>

              <span className="theme-option-copy">
                <strong>{item.name}</strong>
                <small>{item.description}</small>
              </span>
            </motion.button>
          ))}
        </div>

        <div className="settings-subheading accent-heading">
          <strong>Акцентный цвет</strong>
          <span>ПЕРСОНАЛИЗАЦИЯ</span>
        </div>

        <div className="accent-picker">
          {accents.map((item) => (
            <button
              key={item.id}
              className={`accent-option ${
                !rainbowAccent &&
                accent.toLowerCase() === item.value.toLowerCase()
                  ? "selected"
                  : ""
              }`}
              onClick={() => {
                setAccent(item.value);
                setRainbowAccent(false);
              }}
            >
              <span
                style={{ "--swatch": item.value } as CSSProperties}
              />
              {item.name}
              {!rainbowAccent &&
                accent.toLowerCase() === item.value.toLowerCase() && (
                  <Check size={14} />
                )}
            </button>
          ))}

          <button
            className={`accent-option ${
              rainbowAccent ? "selected" : ""
            }`}
            onClick={() => setRainbowAccent(true)}
          >
            <span
              style={{
                background:
                  "linear-gradient(90deg, #ff5757, #ffb454, #b7ff3c, #55d6e8, #a98aff, #ff78b7)",
              }}
            />
            Радужный
            {rainbowAccent && <Check size={14} />}
          </button>
        </div>
      </section>

      {/* Типографика */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-card-icon">
            <Command size={20} />
          </div>
          <div>
            <h2>Типографика</h2>
            <p>
              Выбери шрифт и масштаб текста для всего интерфейса.
            </p>
          </div>
        </div>

        <div className="settings-subheading">
          <strong>Семейство шрифтов</strong>
          <span>8 ВАРИАНТОВ</span>
        </div>

        <div className="accent-picker">
          {fonts.map((item) => (
            <button
              key={item.id}
              className={`accent-option ${
                font === item.id ? "selected" : ""
              }`}
              onClick={() => setFont(item.id)}
              style={{ fontFamily: item.family }}
            >
              {item.name}
              {font === item.id && <Check size={14} />}
            </button>
          ))}
        </div>

        <div className="settings-subheading accent-heading">
          <strong>Масштаб интерфейса</strong>
          <span>5 УРОВНЕЙ</span>
        </div>

        <div className="accent-picker">
          {textScales.map((item) => (
            <button
              key={item.id}
              className={`accent-option ${
                textScale === item.id ? "selected" : ""
              }`}
              onClick={() => setTextScale(item.id)}
            >
              {item.name}
              {textScale === item.id && <Check size={14} />}
            </button>
          ))}
        </div>
      </section>

      {/* Производительность интерфейса */}
      <section className="settings-section">
        <div className="settings-section-heading"><div className="settings-card-icon"><Gauge size={20} /></div><div><h2>Производительность интерфейса</h2><p>Настрой количество визуальных эффектов под возможности компьютера. Режим применяется сразу.</p></div><span className="settings-live"><i />АКТИВНО</span></div>
        <div className="settings-subheading"><strong>Профиль графики</strong><span>4 РЕЖИМА</span></div>
        <div className="performance-profiles-grid">
          {([
            { id: "ultra", title: "Максимальный", tag: "ULTRA", description: "Полные анимации, свечение и размытие" },
            { id: "high", title: "Высокий", tag: "HIGH", description: "Плавные переходы без тяжёлого blur" },
            { id: "balanced", title: "Средний", tag: "BALANCED", description: "Короткое появление и быстрые fade" },
            { id: "low", title: "Низкий", tag: "POTATO", description: "Без анимаций, теней и размытия" },
          ] as const).map((profile) => <button key={profile.id} type="button" className={`performance-profile-card ${performanceMode === profile.id ? "performance-profile-card-active" : ""}`} aria-pressed={performanceMode === profile.id} onClick={() => setPerformanceMode(profile.id)}><span className="performance-profile-tag">{profile.tag}</span><strong>{profile.title}</strong><small>{profile.description}</small>{performanceMode === profile.id && <Check size={16} className="performance-profile-check" />}</button>)}
        </div>
      </section>

      {/* Мониторинг системы */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-card-icon">
            <Activity size={20} />
          </div>
          <div>
            <h2>Мониторинг системы</h2>
            <p>
              Выбери профиль обновления показателей оборудования.
              Изменения применяются сразу.
            </p>
          </div>
          <span className="settings-live">
            <i />
            АКТИВНО
          </span>
        </div>

        <div className="settings-subheading">
          <strong>Профиль обновления</strong>
          <span>4 РЕЖИМА</span>
        </div>

        <div className="metrics-profiles-grid">
          {metricsProfiles.map((profile) => {
            const selected = metricsRefreshMode === profile.id;
            const Icon = profile.Icon;

            return (
              <motion.button
                key={profile.id}
                type="button"
                className={`metrics-profile-card ${
                  selected ? "metrics-profile-card-active" : ""
                }`}
                onClick={() =>
                  setMetricsRefreshMode(profile.id as MetricsRefreshMode)
                }
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
              >
                <div className="metrics-profile-icon">
                  <Icon size={22} />
                </div>

                <strong className="metrics-profile-title">
                  {profile.name}
                </strong>

                <span className="metrics-profile-time">
                  {profile.interval}
                </span>

                <span className="metrics-profile-description">
                  {profile.description}
                </span>

                {selected && (
                  <span className="metrics-profile-check">
                    <Check size={15} />
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        <div className="settings-card">
          <div>
            <strong>Активный профиль</strong>
            <span>
              {activeProfile.name} · {activeProfile.milliseconds}
            </span>
          </div>
          <span className="settings-tag settings-tag-ready">
            АКТИВНО
          </span>
        </div>

        <div className="settings-card">
          <div>
            <strong>Сохранение профиля</strong>
            <span>
              Выбранный режим сохраняется на этом компьютере
            </span>
          </div>
          <span className="settings-tag settings-tag-ready">
            АВТО
          </span>
        </div>
      </section>

      {/* Управление */}
      <section className="settings-section settings-secondary">
        <div className="settings-section-heading compact-heading">
          <div className="settings-card-icon">
            <Command size={20} />
          </div>
          <div>
            <h2>Управление приложением</h2>
            <p>Быстрые клавиши и локальные данные</p>
          </div>
        </div>

        <div className="settings-card">
          <div>
            <strong>Быстрый поиск</strong>
            <span>Открыть командную панель из любого раздела</span>
          </div>
          <kbd>CTRL K</kbd>
        </div>

        <div className="settings-card">
          <div>
            <strong>Сохранение оформления</strong>
            <span>
              Тема, акцент, шрифт и масштаб сохраняются на устройстве
            </span>
          </div>
          <span className="settings-tag settings-tag-ready">
            АКТИВНО
          </span>
        </div>

        <div className="settings-card">
          <div>
            <strong>Хранилище данных</strong>
            <span>
              Локальная база, резервные копии и пути — следующий этап
            </span>
          </div>
          <span className="settings-tag">В РАЗРАБОТКЕ</span>
        </div>
      </section>
    </div>
  );
}
export const SettingsPage = memo(SettingsPageComponent);
