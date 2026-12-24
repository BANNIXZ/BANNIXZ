import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { FontId, PageId, PageInfo, ThemeId } from "../../types";
import type { MonitoringSectionKey } from "../../config/navigation";
import type {
  MetricsRefreshMode,
  SystemMetrics,
} from "../../hooks/useSystemMetrics";
import type { PerformanceMode } from "../../App";
import type { InterfaceDensity, MotionStyle } from "../../hooks/useAppearance";

import { DashboardPage } from "../../pages/DashboardPage";
import { MonitoringPage } from "../../pages/MonitoringPage";
import { WindowsPage } from "../../pages/WindowsPage";
import { SettingsPage } from "../../pages/SettingsPage";
import { HelpPage } from "../../pages/HelpPage";
import { ReleaseNotesPage } from "../../pages/ReleaseNotesPage";
import { PlaceholderPage } from "../../pages/PlaceholderPage";

type Props = {
  performanceMode: PerformanceMode;
  activePage: PageId;
  currentPage: PageInfo;
  activePageIcon: LucideIcon;
  monitoringSection: MonitoringSectionKey;
  onNavigate: (page: PageId, section?: MonitoringSectionKey) => void;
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
  monitoringSection,
  onNavigate,
  appearance,
  metrics,
  metricsError,
}: Props) {
  const reduceMotion =
    performanceMode === "low" || appearance.motionStyle === "reduced";
  const transition = reduceMotion
    ? { duration: 0 }
    : appearance.motionStyle === "precise"
      ? { duration: 0.14, ease: [0.22, 1, 0.36, 1] as const }
      : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

  const PageIcon = activePageIcon;

  return (
    <div className="nebula-page-content" data-performance={performanceMode}>
      <motion.div
        key={activePage}
        className="nebula-page-transition"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition}
      >
        <section className="nebula-page-heading">
          <div className="nebula-page-heading-copy">
            <h1>{currentPage.title}</h1>
            <p>{currentPage.subtitle}</p>
          </div>

          <div className="nebula-session-status">
            <span className="nebula-session-icon">
              <PageIcon size={17} />
            </span>
            <span>
              <strong>Система активна</strong>
              <small>Локальная телеметрия</small>
            </span>
            <CheckCircle2 size={16} />
          </div>
        </section>

        <div className="nebula-page-body">
          {activePage === "dashboard" && (
            <DashboardPage
              onNavigate={onNavigate}
              metrics={metrics}
              performanceMode={performanceMode}
            />
          )}
          {activePage === "monitoring" && (
            <MonitoringPage
              metrics={metrics}
              metricsError={metricsError}
              performanceMode={performanceMode}
              motionStyle={appearance.motionStyle}
              initialSection={monitoringSection}
            />
          )}
          {activePage === "windows" && <WindowsPage />}
          {activePage === "settings" && <SettingsPage {...appearance} />}
          {activePage === "help" && <HelpPage />}
          {activePage === "updates" && <ReleaseNotesPage />}
          {["gaming", "ai", "files", "network", "audio", "automation"].includes(
            activePage
          ) && <PlaceholderPage title={currentPage.title} Icon={activePageIcon} />}
        </div>

        <footer className="nebula-page-footer">
          <span>BANNIXZ HUB v3.0</span>
          <i />
          <span>Локальный режим · Данные не покидают устройство</span>
        </footer>
      </motion.div>
    </div>
  );
}