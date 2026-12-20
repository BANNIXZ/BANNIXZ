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
  const initial =
    performanceMode === "low"
      ? false
      : performanceMode === "balanced"
        ? { opacity: 0 }
        : {
            opacity: 0,
            y: performanceMode === "ultra" ? 6 : 4,
          };

  const animate =
    performanceMode === "balanced"
      ? { opacity: 1 }
      : { opacity: 1, y: 0 };

  const transition =
    performanceMode === "low" || appearance.motionStyle === "reduced"
      ? { duration: 0 }
      : appearance.motionStyle === "precise"
        ? { duration: 0.16, ease: [0.22, 1, 0.36, 1] as const }
        : performanceMode === "balanced"
          ? { duration: 0.20, ease: [0.22, 1, 0.36, 1] as const }
          : {
              duration: performanceMode === "ultra" ? 0.30 : 0.26,
              ease: [0.22, 1, 0.36, 1] as const,
            };

  return (
    <div className="page-content">
      <motion.div
        key={activePage}
        className={`page-transition page-transition-${performanceMode}`}
        initial={initial}
        animate={animate}
        transition={transition}
      >
        <div className="page-heading">
          <div>
            <div className="eyebrow">
              <span className="eyebrow-line" />
              {currentPage.eyebrow}
              <span className="eyebrow-dot">•</span>
              V{APP_VERSION}
            </div>

            <h1>
              {currentPage.title}
            </h1>

            <p className="page-subtitle">{currentPage.subtitle}</p>
          </div>

          <div className="heading-meta">
            <div className="meta-icon">
              <Clock3 size={16} />
            </div>
            <div>
              <span>СЕАНС</span>
              <strong>ЛОКАЛЬНЫЙ РЕЖИМ</strong>
            </div>
          </div>
        </div>

        {activePage === "updates" && <ReleaseNotesPage />}

        {activePage === "dashboard" && (
          <DashboardPage
            onNavigate={onNavigate}
            metrics={metrics}
          />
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

        {activePage === "settings" && (
          <SettingsPage {...appearance} />
        )}

        {activePage === "help" && <HelpPage />}

        {[
          "gaming",
          "ai",
          "files",
          "network",
          "audio",
          "automation",
        ].includes(activePage) && (
          <PlaceholderPage
            title={currentPage.title}
            Icon={activePageIcon}
          />
        )}

        <footer className="page-footer">
          <span className="footer-brand">
            XEON HUB V{APP_VERSION}
          </span>
          <span className="footer-center">СИСТЕМНЫЙ ЦЕНТР</span>
          <span className="footer-status">ЛОКАЛЬНАЯ СЕССИЯ</span>
        </footer>
      </motion.div>
    </div>
  );
}
