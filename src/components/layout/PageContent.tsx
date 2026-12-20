import { motion } from "framer-motion";
import { Clock3 } from "lucide-react";
import type { PageId, PageInfo, ThemeId, FontId } from "../../types";
import type { LucideIcon } from "lucide-react";
import type {
  SystemMetrics,
  MetricsRefreshMode,
} from "../../hooks/useSystemMetrics";
import type { PerformanceMode } from "../../App";
import type { InterfaceDensity, MotionStyle } from "../../hooks/useAppearance";

import { DashboardPage } from "../../pages/DashboardPage";
import { MonitoringPage } from "../../pages/MonitoringPage";
import { WindowsPage } from "../../pages/WindowsPage";
import { SettingsPage } from "../../pages/SettingsPage";
import { HelpPage } from "../../pages/HelpPage";
import { ReleaseNotesPage } from "../../pages/ReleaseNotesPage";
import { APP_VERSION } from "../../config/releases";
import { PlaceholderPage } from "../../pages/PlaceholderPage";

type Props = {
  performanceMode: PerformanceMode;
  activePage: PageId;
  currentPage: PageInfo;
  activePageIcon: LucideIcon;
  onNavigate: (page: PageId) => void;
  metrics: SystemMetrics | null;
  metricsError: string | null;
  appearance: {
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
    metricsRefreshMode: MetricsRefreshMode;
    setMetricsRefreshMode: (value: MetricsRefreshMode) => void;
    performanceMode: PerformanceMode;
    setPerformanceMode: (value: PerformanceMode) => void;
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
};

export function PageContent({
  performanceMode,
  activePage,
  currentPage,
  activePageIcon,
  onNavigate,
  appearance,
  metrics,
  metricsError,
}: Props) {
  const reduceMotion = performanceMode === "low" || appearance.motionStyle === "reduced";
  const transition = reduceMotion
    ? { duration: 0 }
    : appearance.motionStyle === "precise"
      ? { duration: 0.12, ease: [0.2, 0.7, 0.2, 1] as const }
      : performanceMode === "balanced"
        ? { duration: 0.14, ease: [0.2, 0.7, 0.2, 1] as const }
        : { duration: 0.18, ease: [0.2, 0.7, 0.2, 1] as const };

  const PageIcon = activePageIcon;

  return (
    <div className="v3-page-content" data-performance={performanceMode}>
      <motion.div
        key={activePage}
        className="v3-page-transition"
        initial={reduceMotion ? false : { opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition}
      >
        <section className="v3-page-heading">
          <div className="v3-page-heading-main">
            <div className="v3-page-icon"><PageIcon size={21} strokeWidth={1.7} /></div>
            <div>
              <div className="v3-page-kicker">
                <span>{currentPage.eyebrow}</span>
                <i />
                <span>XEON HUB V{APP_VERSION}</span>
              </div>
              <h1>{currentPage.title}</h1>
              <p>{currentPage.subtitle}</p>
            </div>
          </div>
          <div className="v3-session-mark">
            <span className="v3-session-mark-icon"><Clock3 size={15} /></span>
            <span><strong>СЕАНС АКТИВЕН</strong><small>ЛОКАЛЬНОЕ УСТРОЙСТВО</small></span>
            <i />
          </div>
        </section>

        <div className="v3-page-body">
          {activePage === "updates" && <ReleaseNotesPage />}

          {activePage === "dashboard" && (
            <DashboardPage onNavigate={onNavigate} metrics={metrics} />
          )}

          {activePage === "monitoring" && (
            <MonitoringPage
              metrics={metrics}
              metricsError={metricsError}
              performanceMode={performanceMode}
              motionStyle={appearance.motionStyle}
            />
          )}

          {activePage === "windows" && <WindowsPage />}

          {activePage === "settings" && <SettingsPage {...appearance} />}

          {activePage === "help" && <HelpPage />}

          {[
            "gaming",
            "ai",
            "files",
            "network",
            "audio",
            "automation",
          ].includes(activePage) && (
            <PlaceholderPage title={currentPage.title} Icon={activePageIcon} />
          )}
        </div>

        <footer className="v3-page-footer">
          <span><b>XEON HUB</b> V{APP_VERSION}</span>
          <span>ЛОКАЛЬНАЯ СЕССИЯ <i /> НИКАКОЙ ОБЛАЧНОЙ СИНХРОНИЗАЦИИ</span>
        </footer>
      </motion.div>
    </div>
  );
}
