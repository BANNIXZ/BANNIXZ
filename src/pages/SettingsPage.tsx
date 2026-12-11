import { memo, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Check,
  Command,
  Gauge,
  Leaf,
  LayoutGrid,
  Monitor,
  Palette,
  PanelLeft,
  Rocket,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";

import { accents, fonts, themes, textScales } from "../config/appearance";
import type { FontId, ThemeId } from "../types";
import type { MetricsRefreshMode } from "../hooks/useSystemMetrics";
import type { InterfaceDensity, MotionStyle } from "../hooks/useAppearance";
import type { PerformanceMode } from "../App";

type AccentDraft = {
  value: string;
  rainbow: boolean;
};

function applyAccentPreview(value: string, rainbow = false) {
  const root = document.documentElement;

  if (rainbow) {
    root.dataset.accent = "rainbow";
    root.dataset.accentMode = "rainbow";
    root.style.removeProperty("--accent");
    root.style.removeProperty("--accent-rgb");
    return;
  }

  if (!/^#[0-9a-f]{6}$/i.test(value)) return;

  const normalized = value.toLowerCase();
  const red = parseInt(normalized.slice(1, 3), 16);
  const green = parseInt(normalized.slice(3, 5), 16);
  const blue = parseInt(normalized.slice(5, 7), 16);
  const preset = accents.find((item) => item.value.toLowerCase() === normalized);

  root.dataset.accent = preset?.id ?? "custom";
  root.dataset.accentMode = "solid";
  root.style.setProperty("--accent", normalized);
  root.style.setProperty("--accent-rgb", `${red}, ${green}, ${blue}`);
}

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
  interfaceDensity: InterfaceDensity;
  setInterfaceDensity: (value: InterfaceDensity) => void;
  motionStyle: MotionStyle;
  setMotionStyle: (value: MotionStyle) => void;
  ambientEffects: boolean;
  setAmbientEffects: (value: boolean) => void;
  showStartupScreen: boolean;
  setShowStartupScreen: (value: boolean) => void;
  rememberLastPage: boolean;
  setRememberLastPage: (value: boolean) => void;
  sidebarCompact: boolean;
  setSidebarCompact: (value: boolean) => void;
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

const motionProfiles: {
  id: MotionStyle;
  title: string;
  tag: string;
  description: string;
  preview: string;
}[] = [
  {
    id: "fluid",
    title: "Плавный",
    tag: "FLUID",
    description: "Мягкие появления и выразительные переходы",
    preview: "0,40 с",
  },
  {
    id: "precise",
    title: "Быстрый",
    tag: "PRECISE",
    description: "Короткие отклики без долгих перелётов",
    preview: "0,18 с",
  },
  {
    id: "reduced",
    title: "Минимальный",
    tag: "REDUCED",
    description: "Практически без движения, комфортнее для глаз",
    preview: "0 с",
  },
];

const densityProfiles: {
  id: InterfaceDensity;
  title: string;
  description: string;
}[] = [
  {
    id: "comfortable",
    title: "Свободный",
    description: "Больше воздуха между блоками",
  },
  {
    id: "compact",
    title: "Компактный",
    description: "Больше информации на одном экране",
  },
];

function PreferenceSwitch({
  title,
  description,
  checked,
  onChange,
  children,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="settings-preference-row">
      <div className="settings-preference-icon">{children}</div>
      <div className="settings-preference-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        className={`settings-switch ${checked ? "is-on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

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
    interfaceDensity,
    setInterfaceDensity,
    motionStyle,
    setMotionStyle,
    ambientEffects,
    setAmbientEffects,
    showStartupScreen,
    setShowStartupScreen,
    rememberLastPage,
    setRememberLastPage,
    sidebarCompact,
    setSidebarCompact,
  } = props;

  const customAccentInputRef = useRef<HTMLInputElement>(null);
  const draftAccentRef = useRef<AccentDraft | null>(null);
  const committedAccentRef = useRef<AccentDraft>({
    value: accent,
    rainbow: rainbowAccent,
  });
  const [accentDraft, setAccentDraft] = useState<AccentDraft | null>(null);

  const updateAccentDraft = (draft: AccentDraft) => {
    draftAccentRef.current = draft;
    setAccentDraft(draft);
    applyAccentPreview(draft.value, draft.rainbow);
  };

  const cancelAccentDraft = () => {
    draftAccentRef.current = null;
    setAccentDraft(null);
    applyAccentPreview(accent, rainbowAccent);
  };

  const applyAccentDraft = () => {
    const draft = draftAccentRef.current;
    if (!draft) return;

    committedAccentRef.current = draft;
    draftAccentRef.current = null;
    setAccent(draft.value);
    setRainbowAccent(draft.rainbow);
    setAccentDraft(null);
    applyAccentPreview(draft.value, draft.rainbow);
  };

  useEffect(() => {
    committedAccentRef.current = { value: accent, rainbow: rainbowAccent };
  }, [accent, rainbowAccent]);

  // A draft is only a visual override. Leaving Settings without applying it
  // always restores the last committed accent.
  useEffect(() => {
    return () => {
      const committed = committedAccentRef.current;
      applyAccentPreview(committed.value, committed.rainbow);
    };
  }, []);

  useEffect(() => {
    const input = customAccentInputRef.current;
    if (!input) return;

    const previewInput = () => {
      const value = input.value;
      if (!/^#[0-9a-f]{6}$/i.test(value)) return;

      const draft = { value, rainbow: false };
      draftAccentRef.current = draft;
      applyAccentPreview(value, false);
    };

    const commitInput = () => {
      const value = input.value;
      if (!/^#[0-9a-f]{6}$/i.test(value)) return;
      updateAccentDraft({ value, rainbow: false });
    };

    // Preview directly in CSS while the native picker moves. React only
    // receives one update after the user closes/commits the picker.
    input.addEventListener("input", previewInput);
    input.addEventListener("change", commitInput);
    input.addEventListener("blur", commitInput);

    return () => {
      input.removeEventListener("input", previewInput);
      input.removeEventListener("change", commitInput);
      input.removeEventListener("blur", commitInput);
    };
  }, [accent, rainbowAccent]);

  useEffect(() => {
    const input = customAccentInputRef.current;
    if (!input || document.activeElement === input) return;
    const value = accentDraft?.value ?? accent;
    input.value = /^#[0-9a-f]{6}$/i.test(value) ? value : "#ffb454";
  }, [accent, accentDraft]);

  const previewAccent = accentDraft?.value ?? accent;
  const previewRainbow = accentDraft?.rainbow ?? rainbowAccent;
  const accentDraftDirty =
    accentDraft !== null &&
    (accentDraft.rainbow !== rainbowAccent ||
      (!accentDraft.rainbow && accentDraft.value.toLowerCase() !== accent.toLowerCase()));

  const activeProfile =
    metricsProfiles.find((profile) => profile.id === metricsRefreshMode) ??
    metricsProfiles[1];
  const activeTheme = themes.find((item) => item.id === theme) ?? themes[0];
  const activeFont = fonts.find((item) => item.id === font) ?? fonts[0];
  const activeMotion =
    motionProfiles.find((profile) => profile.id === motionStyle) ??
    motionProfiles[0];

  const resetSettings = () => {
    const confirmed = window.confirm(
      "Вернуть все параметры XEON HUB к исходным значениям? Это изменит оформление, анимации и профили мониторинга."
    );
    if (!confirmed) return;

    const resetAccent = { value: "#ffb454", rainbow: false };
    committedAccentRef.current = resetAccent;
    draftAccentRef.current = null;
    setAccentDraft(null);
    applyAccentPreview(resetAccent.value, false);
    setTheme("violet");
    setAccent("#ffb454");
    setFont("inter");
    setTextScale("md");
    setRainbowAccent(false);
    setPerformanceMode("high");
    setMetricsRefreshMode("standard");
    setInterfaceDensity("comfortable");
    setMotionStyle("fluid");
    setAmbientEffects(true);
    setShowStartupScreen(true);
    setRememberLastPage(false);
    setSidebarCompact(false);
  };

  return (
    <div className="settings-page">
      <header className="settings-overview">
        <div className="settings-overview-copy">
          <span className="settings-overview-kicker">ЦЕНТР ПЕРСОНАЛИЗАЦИИ</span>
          <h2>Настрой XEON HUB под себя</h2>
          <p>
            Внешний вид, поведение интерфейса и частота мониторинга.
            Изменения применяются сразу и сохраняются локально.
          </p>
        </div>
        <div className="settings-overview-status">
          <span className="settings-overview-status-dot" />
          ЛОКАЛЬНЫЙ ПРОФИЛЬ
        </div>
      </header>

      <div className="settings-current-settings" aria-label="Текущая конфигурация">
        <div className="settings-current-chip">
          <span>ТЕМА</span>
          <strong>{activeTheme.name}</strong>
        </div>
        <div className="settings-current-chip">
          <span>АКЦЕНТ</span>
          <strong className="settings-current-accent">
            <i style={{ background: rainbowAccent ? "var(--rainbow)" : accent }} />
            {rainbowAccent ? "Радужный" : accent.toUpperCase()}
          </strong>
        </div>
        <div className="settings-current-chip">
          <span>ШРИФТ</span>
          <strong>{activeFont.name}</strong>
        </div>
        <div className="settings-current-chip">
          <span>АНИМАЦИЯ</span>
          <strong>{activeMotion.title}</strong>
        </div>
        <div className="settings-current-chip">
          <span>ОПРОС</span>
          <strong>{activeProfile.milliseconds}</strong>
        </div>
      </div>

      <nav className="settings-quick-nav" aria-label="Разделы настроек">
        <a href="#settings-appearance"><Palette size={15} /> Внешний вид</a>
        <a href="#settings-typography"><Command size={15} /> Текст</a>
        <a href="#settings-interaction"><Sparkles size={15} /> Анимации</a>
        <a href="#settings-monitoring"><Activity size={15} /> Мониторинг</a>
        <a href="#settings-application"><Monitor size={15} /> Приложение</a>
      </nav>

      <section className="settings-section" id="settings-appearance">
        <div className="settings-section-heading">
          <div className="settings-card-icon"><Palette size={20} /></div>
          <div>
            <h2>Внешний вид</h2>
            <p>
              Настрой атмосферу XEON HUB. Цвет можно посмотреть вживую
              и сохранить только после подтверждения.
            </p>
          </div>
          <span className="settings-live"><i /> АКТИВНО</span>
        </div>

        <div className="settings-subheading">
          <strong>Цветовая тема</strong>
          <span>{themes.length} ПРЕСЕТОВ</span>
        </div>

        <div className="theme-grid">
          {themes.map((item) => (
            <motion.button
              key={item.id}
              type="button"
              className={`theme-option ${theme === item.id ? "selected" : ""}`}
              aria-pressed={theme === item.id}
              onClick={() => {
                const nextAccent = { value: item.colors[2], rainbow: false };
                committedAccentRef.current = nextAccent;
                draftAccentRef.current = null;
                setAccentDraft(null);
                applyAccentPreview(nextAccent.value, false);
                setTheme(item.id);
                setAccent(item.colors[2]);
                setRainbowAccent(false);
              }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.985 }}
            >
              <div className={`theme-preview theme-preview-${item.id}`}>
                <div className="theme-preview-sidebar" />
                <div className="theme-preview-content"><i /><i /><i /></div>
                <div className="theme-swatches">
                  {item.colors.map((color) => (
                    <span key={color} style={{ background: color }} />
                  ))}
                </div>
                {theme === item.id && (
                  <span className="theme-check"><Check size={14} /></span>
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
          <span>LIVE PREVIEW · APPLY TO SAVE</span>
        </div>

        <div className="accent-workbench">
          <div className="accent-workbench-controls">
            <div className="accent-palette-grid">
              {accents.map((item) => {
                const selected =
                  !previewRainbow &&
                  previewAccent.toLowerCase() === item.value.toLowerCase();

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`accent-swatch-card ${selected ? "is-selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => updateAccentDraft({ value: item.value, rainbow: false })}
                  >
                    <span
                      className="accent-swatch-color"
                      style={{ "--swatch-color": item.value } as CSSProperties}
                    >
                      {selected && <Check size={16} />}
                    </span>
                    <span className="accent-swatch-label">{item.name}</span>
                    <code>{item.value.toUpperCase()}</code>
                  </button>
                );
              })}

              <button
                type="button"
                className={`accent-swatch-card accent-swatch-rainbow ${previewRainbow ? "is-selected" : ""}`}
                aria-pressed={previewRainbow}
                onClick={() => updateAccentDraft({ value: previewAccent, rainbow: true })}
              >
                <span className="accent-swatch-color settings-rainbow-swatch">
                  {previewRainbow && <Check size={16} />}
                </span>
                <span className="accent-swatch-label">Спектр</span>
                <code>RAINBOW</code>
              </button>

              <label className="accent-swatch-card accent-swatch-custom" htmlFor="settings-custom-accent">
                <span
                  className="accent-swatch-color"
                  style={{ "--swatch-color": previewAccent } as CSSProperties}
                >
                  <Palette size={17} />
                </span>
                <span className="accent-swatch-label">Свой цвет</span>
                <code>{previewRainbow ? "HEX / RGB" : previewAccent.toUpperCase()}</code>
                <input
                  ref={customAccentInputRef}
                  id="settings-custom-accent"
                  type="color"
                  defaultValue={/^#[0-9a-f]{6}$/i.test(accent) ? accent : "#ffb454"}
                  aria-label="Выбрать собственный акцентный цвет"
                />
              </label>
            </div>

            <div className="accent-draft-actions">
              <div className="accent-draft-status">
                <span className={`accent-draft-indicator ${accentDraftDirty ? "is-pending" : ""}`} />
                <span>{accentDraftDirty ? "Есть несохранённые изменения" : "Текущий цвет применён"}</span>
              </div>
              <div className="accent-draft-buttons">
                <button
                  type="button"
                  className="accent-cancel-button"
                  onClick={cancelAccentDraft}
                  disabled={!accentDraftDirty}
                >
                  Отменить
                </button>
                <button
                  type="button"
                  className="accent-apply-button"
                  onClick={applyAccentDraft}
                  disabled={!accentDraftDirty}
                >
                  <Check size={15} />
                  Применить
                </button>
              </div>
            </div>
          </div>

          <aside className="accent-live-preview" aria-label="Предпросмотр интерфейса XEON HUB">
            <div className="accent-preview-heading">
              <div>
                <span>LIVE PREVIEW</span>
                <strong>Так будет выглядеть XEON HUB</strong>
              </div>
              <span className="accent-preview-live"><i /> LIVE</span>
            </div>

            <div className="accent-preview-window">
              <div className="accent-preview-sidebar">
                <span className="accent-preview-mark">X</span>
                <span className="accent-preview-nav is-active"><i /> Обзор</span>
                <span className="accent-preview-nav"><i /> Мониторинг</span>
                <span className="accent-preview-nav"><i /> Настройки</span>
                <span className="accent-preview-sidebar-foot">LOCAL CORE</span>
              </div>

              <div className="accent-preview-content">
                <div className="accent-preview-topbar">
                  <div>
                    <span>РАБОЧЕЕ ПРОСТРАНСТВО</span>
                    <strong>Состояние системы</strong>
                  </div>
                  <span className="accent-preview-avatar">X</span>
                </div>

                <div className="accent-preview-metrics">
                  <div className="accent-preview-metric">
                    <span className="accent-preview-metric-icon"><Activity size={13} /></span>
                    <small>ПРОЦЕССОР</small>
                    <strong>24.8<span>%</span></strong>
                    <i><b style={{ width: "42%" }} /></i>
                  </div>
                  <div className="accent-preview-metric">
                    <span className="accent-preview-metric-icon"><Monitor size={13} /></span>
                    <small>ВИДЕОКАРТА</small>
                    <strong>38.2<span>%</span></strong>
                    <i><b style={{ width: "63%" }} /></i>
                  </div>
                </div>

                <div className="accent-preview-footer">
                  <span><i /> СИСТЕМА АКТИВНА</span>
                  <button type="button" tabIndex={-1}>Открыть мониторинг <span>↗</span></button>
                </div>
              </div>
            </div>

            <div className="accent-preview-caption">
              <span className="accent-preview-current-color" />
              <span>{previewRainbow ? "Динамический спектр" : `Выбранный оттенок · ${previewAccent.toUpperCase()}`}</span>
            </div>
          </aside>
        </div>
      </section>

      <section className="settings-section" id="settings-typography">
        <div className="settings-section-heading">
          <div className="settings-card-icon"><Command size={20} /></div>
          <div>
            <h2>Типографика</h2>
            <p>Выбери семейство шрифта и масштаб текста для всего интерфейса.</p>
          </div>
        </div>

        <div className="settings-subheading">
          <strong>Семейство шрифтов</strong>
          <span>{fonts.length} ВАРИАНТОВ</span>
        </div>
        <div className="accent-picker">
          {fonts.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`accent-option ${font === item.id ? "selected" : ""}`}
              aria-pressed={font === item.id}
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
          <span>{textScales.length} УРОВНЕЙ</span>
        </div>
        <div className="accent-picker">
          {textScales.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`accent-option ${textScale === item.id ? "selected" : ""}`}
              aria-pressed={textScale === item.id}
              onClick={() => setTextScale(item.id)}
            >
              {item.name}
              {textScale === item.id && <Check size={14} />}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section" id="settings-graphics">
        <div className="settings-section-heading">
          <div className="settings-card-icon"><Gauge size={20} /></div>
          <div>
            <h2>Производительность интерфейса</h2>
            <p>
              Общая нагрузка от визуальных эффектов. Выбери профиль
              под возможности компьютера.
            </p>
          </div>
          <span className="settings-live"><i /> АКТИВНО</span>
        </div>
        <div className="settings-subheading">
          <strong>Профиль графики</strong>
          <span>4 РЕЖИМА</span>
        </div>
        <div className="performance-profiles-grid">
          {([
            { id: "ultra", title: "Максимальный", tag: "ULTRA", description: "Полные анимации, свечение и размытие" },
            { id: "high", title: "Высокий", tag: "HIGH", description: "Плавные переходы без тяжёлого blur" },
            { id: "balanced", title: "Средний", tag: "BALANCED", description: "Короткое появление и быстрые fade" },
            { id: "low", title: "Низкий", tag: "POTATO", description: "Без анимаций, теней и размытия" },
          ] as const).map((profile) => (
            <button
              key={profile.id}
              type="button"
              className={`performance-profile-card ${performanceMode === profile.id ? "performance-profile-card-active" : ""}`}
              aria-pressed={performanceMode === profile.id}
              onClick={() => setPerformanceMode(profile.id)}
            >
              <span className="performance-profile-tag">{profile.tag}</span>
              <strong>{profile.title}</strong>
              <small>{profile.description}</small>
              {performanceMode === profile.id && <Check size={16} className="performance-profile-check" />}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section" id="settings-interaction">
        <div className="settings-section-heading">
          <div className="settings-card-icon"><Sparkles size={20} /></div>
          <div>
            <h2>Анимации и поведение</h2>
            <p>
              Управляй характером переходов, плотностью интерфейса,
              декоративными эффектами и стартовым экраном.
            </p>
          </div>
        </div>

        <div className="settings-subheading">
          <strong>Стиль анимации</strong>
          <span>ПРИМЕНЯЕТСЯ К ПЕРЕХОДАМ</span>
        </div>
        <div className="settings-motion-grid">
          {motionProfiles.map((profile) => (
            <button
              key={profile.id}
              type="button"
              className={`settings-motion-card ${motionStyle === profile.id ? "is-selected" : ""}`}
              aria-pressed={motionStyle === profile.id}
              onClick={() => setMotionStyle(profile.id)}
            >
              <span className="settings-motion-card-top">
                <span className="settings-motion-tag">{profile.tag}</span>
                {motionStyle === profile.id && <Check size={16} />}
              </span>
              <strong>{profile.title}</strong>
              <span>{profile.description}</span>
              <small>{profile.preview} · длительность перехода</small>
              <i className={`settings-motion-preview settings-motion-preview-${profile.id}`} />
            </button>
          ))}
        </div>

        <div className="settings-subheading accent-heading">
          <strong>Плотность интерфейса</strong>
          <span>РАЗМЕРЫ И ОТСТУПЫ</span>
        </div>
        <div className="settings-density-grid">
          {densityProfiles.map((profile) => (
            <button
              key={profile.id}
              type="button"
              className={`settings-density-card ${interfaceDensity === profile.id ? "is-selected" : ""}`}
              aria-pressed={interfaceDensity === profile.id}
              onClick={() => setInterfaceDensity(profile.id)}
            >
              <span className={`settings-density-preview settings-density-preview-${profile.id}`}>
                <i /><i /><i />
              </span>
              <span>
                <strong>{profile.title}</strong>
                <small>{profile.description}</small>
              </span>
              {interfaceDensity === profile.id && <Check size={16} />}
            </button>
          ))}
        </div>

        <div className="settings-preference-list">
          <PreferenceSwitch
            title="Атмосферные эффекты"
            description="Пульсация логотипа, мягкое свечение и декоративные переливы"
            checked={ambientEffects}
            onChange={setAmbientEffects}
          >
            <Sparkles size={18} />
          </PreferenceSwitch>
          <PreferenceSwitch
            title="Стартовая заставка"
            description="Показывать анимированный экран XEON HUB при следующем запуске"
            checked={showStartupScreen}
            onChange={setShowStartupScreen}
          >
            <Rocket size={18} />
          </PreferenceSwitch>
          <PreferenceSwitch
            title="Запоминать последний раздел"
            description="При следующем запуске открывать страницу, на которой ты закончил работу"
            checked={rememberLastPage}
            onChange={setRememberLastPage}
          >
            <Monitor size={18} />
          </PreferenceSwitch>
          <PreferenceSwitch
            title="Компактная боковая панель"
            description="Сворачивать меню до иконок и запоминать выбранное состояние"
            checked={sidebarCompact}
            onChange={setSidebarCompact}
          >
            <PanelLeft size={18} />
          </PreferenceSwitch>
        </div>
      </section>

      <section className="settings-section" id="settings-monitoring">
        <div className="settings-section-heading">
          <div className="settings-card-icon"><Activity size={20} /></div>
          <div>
            <h2>Мониторинг системы</h2>
            <p>
              Выбери профиль обновления показателей оборудования.
              Частота влияет на период опроса датчиков.
            </p>
          </div>
          <span className="settings-live"><i /> АКТИВНО</span>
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
                className={`metrics-profile-card ${selected ? "metrics-profile-card-active" : ""}`}
                aria-pressed={selected}
                onClick={() => setMetricsRefreshMode(profile.id as MetricsRefreshMode)}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
              >
                <div className="metrics-profile-icon"><Icon size={22} /></div>
                <strong className="metrics-profile-title">{profile.name}</strong>
                <span className="metrics-profile-time">{profile.interval}</span>
                <span className="metrics-profile-description">{profile.description}</span>
                {selected && <span className="metrics-profile-check"><Check size={15} /></span>}
              </motion.button>
            );
          })}
        </div>

        <div className="settings-profile-summary">
          <div>
            <span className="settings-profile-summary-label">АКТИВНЫЙ ПРОФИЛЬ</span>
            <strong>{activeProfile.name}</strong>
            <small>{activeProfile.milliseconds} между циклами опроса</small>
          </div>
          <div className="settings-profile-summary-value">{activeProfile.interval}</div>
        </div>
        <div className="settings-card">
          <div>
            <strong>Сохранение профиля</strong>
            <span>Выбранный режим автоматически сохраняется на этом компьютере</span>
          </div>
          <span className="settings-tag settings-tag-ready">АВТО</span>
        </div>
      </section>

      <section className="settings-section settings-secondary" id="settings-application">
        <div className="settings-section-heading compact-heading">
          <div className="settings-card-icon"><LayoutGrid size={20} /></div>
          <div>
            <h2>Управление приложением</h2>
            <p>Горячие клавиши и локальные параметры XEON HUB</p>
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
            <strong>Закрытие окон и панелей</strong>
            <span>Нажми Escape, чтобы закрыть поиск или панель уведомлений</span>
          </div>
          <kbd>ESC</kbd>
        </div>
        <div className="settings-card">
          <div>
            <strong>Открыть настройки</strong>
            <span>Быстрый переход к параметрам приложения из любого раздела</span>
          </div>
          <kbd>CTRL ,</kbd>
        </div>
        <div className="settings-card">
          <div>
            <strong>Сохранение оформления</strong>
            <span>Тема, цвет, шрифт, масштаб и эффекты хранятся локально</span>
          </div>
          <span className="settings-tag settings-tag-ready">АКТИВНО</span>
        </div>
        <div className="settings-card">
          <div>
            <strong>Хранилище данных</strong>
            <span>Локальная база, резервные копии и пути — отдельный этап разработки</span>
          </div>
          <span className="settings-tag">В РАЗРАБОТКЕ</span>
        </div>
        <div className="settings-reset-row">
          <div>
            <strong>Сбросить параметры</strong>
            <span>Вернуть оформление, эффекты, плотность и частоту мониторинга к исходному профилю</span>
          </div>
          <button type="button" className="settings-reset-button" onClick={resetSettings}>
            <RotateCcw size={15} />
            Сбросить всё
          </button>
        </div>
      </section>
    </div>
  );
}

export const SettingsPage = memo(SettingsPageComponent);
