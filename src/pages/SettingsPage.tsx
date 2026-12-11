import { memo, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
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

type HsvColor = {
  h: number;
  s: number;
  v: number;
};

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function hexToHsv(hex: string): HsvColor {
  const safeHex = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#ffb454";
  const red = parseInt(safeHex.slice(1, 3), 16) / 255;
  const green = parseInt(safeHex.slice(3, 5), 16) / 255;
  const blue = parseInt(safeHex.slice(5, 7), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;

  if (delta !== 0) {
    if (max === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (max === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
  }

  if (hue < 0) hue += 360;
  return { h: hue, s: max === 0 ? 0 : delta / max, v: max };
}

function hsvToHex({ h, s, v }: HsvColor): string {
  const chroma = v * s;
  const huePart = h / 60;
  const x = chroma * (1 - Math.abs((huePart % 2) - 1));
  const match = v - chroma;
  let rgb: [number, number, number];

  if (huePart < 1) rgb = [chroma, x, 0];
  else if (huePart < 2) rgb = [x, chroma, 0];
  else if (huePart < 3) rgb = [0, chroma, x];
  else if (huePart < 4) rgb = [0, x, chroma];
  else if (huePart < 5) rgb = [x, 0, chroma];
  else rgb = [chroma, 0, x];

  return (
    "#" +
    rgb
      .map((channel) =>
        Math.round((channel + match) * 255)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

function hexToRgbText(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return "255, 180, 84";
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ].join(", ");
}

function setAccentVariables(element: HTMLElement, value: string) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) return;

  const normalized = value.toLowerCase();
  const red = parseInt(normalized.slice(1, 3), 16);
  const green = parseInt(normalized.slice(3, 5), 16);
  const blue = parseInt(normalized.slice(5, 7), 16);
  const rgb = `${red}, ${green}, ${blue}`;

  element.style.setProperty("--accent", normalized);
  element.style.setProperty("--accent-rgb", rgb);
  element.style.setProperty("--accent-soft", `rgba(${rgb}, .12)`);
  element.style.setProperty("--accent-border", `rgba(${rgb}, .3)`);
  element.style.setProperty("--accent-glow", `rgba(${rgb}, .25)`);
}

function applyAccentPreview(value: string, rainbow = false) {
  const root = document.documentElement;

  if (rainbow) {
    root.dataset.accent = "rainbow";
    root.dataset.accentMode = "rainbow";
    root.style.removeProperty("--accent");
    root.style.removeProperty("--accent-rgb");
    root.style.removeProperty("--accent-soft");
    root.style.removeProperty("--accent-border");
    root.style.removeProperty("--accent-glow");
    return;
  }

  if (!/^#[0-9a-f]{6}$/i.test(value)) return;

  const normalized = value.toLowerCase();
  const preset = accents.find((item) => item.value.toLowerCase() === normalized);

  root.dataset.accent = preset?.id ?? "custom";
  root.dataset.accentMode = "solid";
  setAccentVariables(root, normalized);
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

  const initialPickerColor = hexToHsv(accent);
  const [pickerColor, setPickerColor] = useState<HsvColor>(initialPickerColor);
  const pickerColorRef = useRef<HsvColor>(initialPickerColor);
  const draftAccentRef = useRef<AccentDraft | null>(null);
  const committedAccentRef = useRef<AccentDraft>({
    value: accent,
    rainbow: rainbowAccent,
  });
  const [accentDraft, setAccentDraft] = useState<AccentDraft | null>(null);
  const [customPickerOpen, setCustomPickerOpen] = useState(false);
  const colorWheelRef = useRef<HTMLDivElement>(null);
  const wheelThumbRef = useRef<HTMLSpanElement>(null);
  const brightnessThumbRef = useRef<HTMLSpanElement>(null);
  const hexLabelRef = useRef<HTMLElement>(null);
  const rgbLabelRef = useRef<HTMLElement>(null);
  const pickerCurrentHexRef = useRef<HTMLElement>(null);
  const brightnessValueRef = useRef<HTMLElement>(null);
  const previewCaptionRef = useRef<HTMLSpanElement>(null);
  const previewPanelRef = useRef<HTMLElement>(null);

  const syncAccentPreviewPanel = (draft: AccentDraft) => {
    const panel = previewPanelRef.current;
    if (!panel) return;

    panel.dataset.rainbowPreview = draft.rainbow ? "true" : "false";
    setAccentVariables(panel, draft.rainbow ? "#ffb454" : draft.value);
  };

  const syncPickerPosition = (color: HsvColor, hex: string) => {
    pickerColorRef.current = color;
    const angle = ((color.h - 90) * Math.PI) / 180;
    const radius = color.s * 50;
    const left = 50 + Math.cos(angle) * radius;
    const top = 50 + Math.sin(angle) * radius;
    colorWheelRef.current?.style.setProperty("--picker-brightness", String(color.v));
    colorWheelRef.current?.style.setProperty("--picker-hue", `hsl(${color.h} 100% 50%)`);
    wheelThumbRef.current?.style.setProperty("left", `${left}%`);
    wheelThumbRef.current?.style.setProperty("top", `${top}%`);
    brightnessThumbRef.current?.style.setProperty("left", `${color.v * 100}%`);
    if (hexLabelRef.current) hexLabelRef.current.textContent = hex.toUpperCase();
    if (rgbLabelRef.current) rgbLabelRef.current.textContent = hexToRgbText(hex);
    if (pickerCurrentHexRef.current) pickerCurrentHexRef.current.textContent = hex.toUpperCase();
    if (brightnessValueRef.current) brightnessValueRef.current.textContent = `${Math.round(color.v * 100)}%`;
    brightnessThumbRef.current?.parentElement?.style.setProperty("--picker-hue", `hsl(${color.h} 100% 50%)`);
  };

  const syncPickerColor = (hex: string) => {
    const hsv = hexToHsv(hex);
    setPickerColor(hsv);
    syncPickerPosition(hsv, hex);
  };

  const updateAccentDraft = (draft: AccentDraft) => {
    draftAccentRef.current = draft;
    setAccentDraft(draft);
    applyAccentPreview(draft.value, draft.rainbow);
    syncAccentPreviewPanel(draft);

    if (!draft.rainbow) {
      syncPickerColor(draft.value);
      if (previewCaptionRef.current) {
        previewCaptionRef.current.textContent = `Выбранный оттенок · ${draft.value.toUpperCase()}`;
      }
    } else if (previewCaptionRef.current) {
      previewCaptionRef.current.textContent = "Динамический спектр";
    }
  };

  const cancelAccentDraft = () => {
    draftAccentRef.current = null;
    setAccentDraft(null);
    applyAccentPreview(accent, rainbowAccent);
    syncAccentPreviewPanel({ value: accent, rainbow: rainbowAccent });
    syncPickerColor(accent);
    if (previewCaptionRef.current) {
      previewCaptionRef.current.textContent = rainbowAccent
        ? "Динамический спектр"
        : `Выбранный оттенок · ${accent.toUpperCase()}`;
    }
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
    syncAccentPreviewPanel(draft);
    setCustomPickerOpen(false);
  };

  const updatePickerFromPointer = (
    event: ReactPointerEvent<HTMLDivElement>,
    mode: "wheel" | "brightness"
  ) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;

    const current = pickerColorRef.current;
    let next: HsvColor;

    if (mode === "brightness") {
      const horizontal = clamp01((event.clientX - bounds.left) / bounds.width);
      next = { ...current, v: horizontal };
    } else {
      const centerX = bounds.left + bounds.width / 2;
      const centerY = bounds.top + bounds.height / 2;
      const dx = event.clientX - centerX;
      const dy = event.clientY - centerY;
      const radius = Math.max(1, Math.min(bounds.width, bounds.height) / 2);
      const distance = Math.min(radius, Math.hypot(dx, dy));
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      next = {
        ...current,
        h: (angle + 360) % 360,
        s: clamp01(distance / radius),
      };
    }

    const hex = hsvToHex(next);
    draftAccentRef.current = { value: hex, rainbow: false };
    applyAccentPreview(hex, false);
    syncAccentPreviewPanel({ value: hex, rainbow: false });
    syncPickerPosition(next, hex);

    if (previewCaptionRef.current) {
      previewCaptionRef.current.textContent = `Выбранный оттенок · ${hex.toUpperCase()}`;
    }
  };

  const beginPickerPointer = (
    event: ReactPointerEvent<HTMLDivElement>,
    mode: "wheel" | "brightness"
  ) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    updatePickerFromPointer(event, mode);
    const draft = draftAccentRef.current;
    if (draft) setAccentDraft(draft);
  };

  const movePickerPointer = (
    event: ReactPointerEvent<HTMLDivElement>,
    mode: "wheel" | "brightness"
  ) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    updatePickerFromPointer(event, mode);
  };

  const endPickerPointer = () => {
    const draft = draftAccentRef.current;
    if (draft) {
      setAccentDraft(draft);
      setPickerColor(pickerColorRef.current);
    }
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

  const previewAccent = accentDraft?.value ?? accent;
  const previewRainbow = accentDraft?.rainbow ?? rainbowAccent;
  const previewPanelColor = previewRainbow ? "#ffb454" : previewAccent;
  const previewPanelRgb = hexToRgbText(previewPanelColor);
  const previewPanelStyle = {
    "--accent": previewPanelColor,
    "--accent-rgb": previewPanelRgb,
    "--accent-soft": `rgba(${previewPanelRgb}, .12)`,
    "--accent-border": `rgba(${previewPanelRgb}, .3)`,
    "--accent-glow": `rgba(${previewPanelRgb}, .25)`,
  } as CSSProperties;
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
    syncAccentPreviewPanel(resetAccent);
    syncPickerColor(resetAccent.value);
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
                syncAccentPreviewPanel(nextAccent);
                syncPickerColor(nextAccent.value);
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

              <button
                type="button"
                className={`accent-swatch-card accent-swatch-custom ${customPickerOpen ? "is-selected" : ""}`}
                aria-expanded={customPickerOpen}
                aria-controls="xeon-custom-color-picker"
                onClick={() => {
                  syncPickerColor(previewAccent);
                  setCustomPickerOpen((open) => !open);
                }}
              >
                <span
                  className="accent-swatch-color"
                  style={{ "--swatch-color": previewAccent } as CSSProperties}
                >
                  <Palette size={17} />
                </span>
                <span className="accent-swatch-label">Свой цвет</span>
                <code>{previewRainbow ? "HEX / RGB" : previewAccent.toUpperCase()}</code>
              </button>
            </div>

            {customPickerOpen && (
              <div className="accent-custom-picker" id="xeon-custom-color-picker">
                <div className="accent-custom-picker-head">
                  <div>
                    <span>ПОЛЬЗОВАТЕЛЬСКИЙ ОТТЕНОК</span>
                    <strong>Точная настройка цвета</strong>
                  </div>
                  <span className="accent-picker-current-dot" style={{ background: previewRainbow ? "var(--rainbow)" : previewAccent }} />
                </div>

                <div className="accent-picker-layout">
                  <div className="accent-wheel-stage">
                    <div
                      ref={colorWheelRef}
                      className="accent-color-wheel"
                      style={{ "--picker-brightness": pickerColor.v } as CSSProperties}
                      role="slider"
                      aria-label="Цветовой круг: оттенок и насыщенность"
                      aria-valuetext={previewAccent.toUpperCase()}
                      tabIndex={0}
                      onPointerDown={(event) => beginPickerPointer(event, "wheel")}
                      onPointerMove={(event) => movePickerPointer(event, "wheel")}
                      onPointerUp={endPickerPointer}
                      onPointerCancel={endPickerPointer}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowLeft" || event.key === "ArrowRight" ||
                            event.key === "ArrowUp" || event.key === "ArrowDown") {
                          event.preventDefault();
                          const current = pickerColorRef.current;
                          const step = event.shiftKey ? 0.1 : 0.025;
                          const next = {
                            ...current,
                            h: (current.h + (event.key === "ArrowRight" ? 3 : event.key === "ArrowLeft" ? 357 : 0)) % 360,
                            s: clamp01(current.s + (event.key === "ArrowDown" ? -step : event.key === "ArrowUp" ? step : 0)),
                          };
                          const hex = hsvToHex(next);
                          draftAccentRef.current = { value: hex, rainbow: false };
                          setAccentDraft({ value: hex, rainbow: false });
                          setPickerColor(next);
                          applyAccentPreview(hex, false);
    syncAccentPreviewPanel({ value: hex, rainbow: false });
                          syncPickerPosition(next, hex);
                          if (previewCaptionRef.current) previewCaptionRef.current.textContent = `Выбранный оттенок · ${hex.toUpperCase()}`;
                        }
                      }}
                    >
                      <span
                        ref={wheelThumbRef}
                        className="accent-wheel-thumb"
                        style={{
                          left: `${50 + Math.cos(((pickerColor.h - 90) * Math.PI) / 180) * pickerColor.s * 50}%`,
                          top: `${50 + Math.sin(((pickerColor.h - 90) * Math.PI) / 180) * pickerColor.s * 50}%`,
                        }}
                      />
                      <span className="accent-wheel-center" />
                    </div>
                  </div>

                  <div className="accent-picker-tools">
                    <div className="accent-wheel-legend">
                      <span>ЦВЕТОВОЕ КОЛЕСО</span>
                      <strong>Оттенок · Насыщенность</strong>
                    </div>

                    <div className="accent-brightness-control">
                      <div className="accent-brightness-label">
                        <span>ЯРКОСТЬ</span>
                        <strong ref={brightnessValueRef}>{Math.round(pickerColor.v * 100)}%</strong>
                      </div>
                      <div
                        className="accent-brightness-track"
                        style={{ "--picker-hue": `hsl(${pickerColor.h} 100% 50%)` } as CSSProperties}
                        role="slider"
                        aria-label="Яркость выбранного цвета"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(pickerColor.v * 100)}
                        tabIndex={0}
                        onPointerDown={(event) => beginPickerPointer(event, "brightness")}
                        onPointerMove={(event) => movePickerPointer(event, "brightness")}
                        onPointerUp={endPickerPointer}
                        onPointerCancel={endPickerPointer}
                        onKeyDown={(event) => {
                          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                            event.preventDefault();
                            const next = {
                              ...pickerColorRef.current,
                              v: clamp01(pickerColorRef.current.v + (event.key === "ArrowRight" ? 0.04 : -0.04)),
                            };
                            const hex = hsvToHex(next);
                            draftAccentRef.current = { value: hex, rainbow: false };
                            setAccentDraft({ value: hex, rainbow: false });
                            setPickerColor(next);
                            applyAccentPreview(hex, false);
    syncAccentPreviewPanel({ value: hex, rainbow: false });
                            syncPickerPosition(next, hex);
                            if (previewCaptionRef.current) previewCaptionRef.current.textContent = `Выбранный оттенок · ${hex.toUpperCase()}`;
                          }
                        }}
                      >
                        <span
                          ref={brightnessThumbRef}
                          className="accent-brightness-thumb"
                          style={{ left: `${pickerColor.v * 100}%` }}
                        />
                      </div>
                    </div>

                    <div className="accent-wheel-current">
                      <span className="accent-wheel-current-dot" style={{ background: previewRainbow ? "var(--rainbow)" : previewAccent }} />
                      <div>
                        <span>ТЕКУЩИЙ ОТТЕНОК</span>
                        <strong ref={pickerCurrentHexRef}>{previewAccent.toUpperCase()}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="accent-picker-readouts">
                  <div className="accent-picker-readout accent-picker-hex">
                    <span>HEX</span>
                    <strong ref={hexLabelRef}>{previewAccent.toUpperCase()}</strong>
                  </div>
                  <div className="accent-picker-readout">
                    <span>RGB</span>
                    <strong ref={rgbLabelRef}>{hexToRgbText(previewAccent)}</strong>
                  </div>
                  <div className="accent-picker-color-chip" style={{ background: previewRainbow ? "var(--rainbow)" : previewAccent }} />
                </div>
                <p className="accent-picker-hint">Выбери оттенок по кругу, насыщенность — ближе к краю, а яркость настрой отдельным ползунком.</p>
              </div>
            )}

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

          <aside ref={previewPanelRef} data-rainbow-preview={previewRainbow ? "true" : "false"} style={previewPanelStyle} className="accent-live-preview" aria-label="Предпросмотр интерфейса XEON HUB">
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
              <span ref={previewCaptionRef}>{previewRainbow ? "Динамический спектр" : `Выбранный оттенок · ${previewAccent.toUpperCase()}`}</span>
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
