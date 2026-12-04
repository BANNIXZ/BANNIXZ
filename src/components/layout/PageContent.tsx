import { motion } from "framer-motion";
import { Clock3 } from "lucide-react";
import type { PageId, PageInfo, ThemeId, FontId } from "../../types";
import type { LucideIcon } from "lucide-react";
import type {
  SystemMetrics,
  MetricsRefreshMode,
} from "../../hooks/useSystemMetrics";
import type { PerformanceMode } from "../../App";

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
            y: performanceMode === "ultra" ? 14 : 8,
          };

  const animate =
    performanceMode === "balanced"
      ? { opacity: 1 }
      : { opacity: 1, y: 0 };

  const transition =
    performanceMode === "low"
      ? { duration: 0 }
      : performanceMode === "balanced"
        ? { duration: 0.14, ease: "easeOut" as const }
        : {
            duration: performanceMode === "ultra" ? 0.48 : 0.34,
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
              {activePage === "dashboard" ? (
                <>
                  Твой центр
                  <br />
                  <span>управления.</span>
                </>
              ) : (
                currentPage.title
              )}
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
          <span className="footer-center">SYSTEM CONTROL</span>
          <span className="footer-status">LOCAL BUILD</span>
        </footer>
      </motion.div>
    </div>
  );
}
