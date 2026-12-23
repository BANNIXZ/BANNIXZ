import { motion } from "framer-motion";
import { Activity, CheckCircle2 } from "lucide-react";
import type { PageId, PageInfo, ThemeId, FontId } from "../../types";
import type { LucideIcon } from "lucide-react";
import type { SystemMetrics, MetricsRefreshMode } from "../../hooks/useSystemMetrics";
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
  onNavigate: (page: PageId) => void;
  metrics: SystemMetrics | null;
  metricsError: string | null;
  appearance: {
    theme: ThemeId; setTheme: (value: ThemeId) => void;
    accent: string; setAccent: (value: string) => void;
    font: FontId; setFont: (value: FontId) => void;
    textScale: string; setTextScale: (value: string) => void;
    rainbowAccent: boolean; setRainbowAccent: (value: boolean) => void;
    metricsRefreshMode: MetricsRefreshMode; setMetricsRefreshMode: (value: MetricsRefreshMode) => void;
    performanceMode: PerformanceMode; setPerformanceMode: (value: PerformanceMode) => void;
    interfaceDensity: InterfaceDensity; setInterfaceDensity: (value: InterfaceDensity) => void;
    motionStyle: MotionStyle; setMotionStyle: (value: MotionStyle) => void;
    ambientEffects: boolean; setAmbientEffects: (value: boolean) => void;
    showStartupScreen: boolean; setShowStartupScreen: (value: boolean) => void;
    rememberLastPage: boolean; setRememberLastPage: (value: boolean) => void;
    sidebarCompact: boolean; setSidebarCompact: (value: boolean) => void;
  };
};

export function PageContent({ performanceMode, activePage, currentPage, activePageIcon, onNavigate, appearance, metrics, metricsError }: Props) {
  const reduceMotion = performanceMode === "low" || appearance.motionStyle === "reduced";
  const transition = reduceMotion ? { duration: 0 } : appearance.motionStyle === "precise"
    ? { duration: 0.12, ease: [0.2, 0.7, 0.2, 1] as const }
    : { duration: 0.18, ease: [0.2, 0.7, 0.2, 1] as const };
  const PageIcon = activePageIcon;

  return (
    <div className="nebula-page-content" data-performance={performanceMode}>
      <motion.div key={activePage} className="nebula-page-transition"
        initial={reduceMotion ? false : { opacity: 0, y: 7 }}
        animate={{ opacity: 1, y: 0 }} transition={transition}>
        <section className="nebula-page-heading">
          <div className="nebula-page-heading-copy">
            <div className="nebula-page-eyebrow"><span className="nebula-eyebrow-line" />{currentPage.eyebrow}<i /> XEON HUB V3.0</div>
            <h1>{currentPage.title}</h1>
            <p>{currentPage.subtitle}</p>
          </div>
          <div className="nebula-session-status">
            <span className="nebula-session-icon"><PageIcon size={17} /></span>
            <span><strong>СИСТЕМА АКТИВНА</strong><small>ЛОКАЛЬНЫЙ РЕЖИМ</small></span>
            <CheckCircle2 size={15} />
          </div>
        </section>

        <div className="nebula-page-body">
          {activePage === "dashboard" && <DashboardPage onNavigate={onNavigate} metrics={metrics} />}
          {activePage === "monitoring" && <MonitoringPage metrics={metrics} metricsError={metricsError} performanceMode={performanceMode} motionStyle={appearance.motionStyle} />}
          {activePage === "windows" && <WindowsPage />}
          {activePage === "settings" && <SettingsPage {...appearance} />}
          {activePage === "help" && <HelpPage />}
          {activePage === "updates" && <ReleaseNotesPage />}
          {["gaming", "ai", "files", "network", "audio", "automation"].includes(activePage) &&
            <PlaceholderPage title={currentPage.title} Icon={activePageIcon} />}
        </div>

        <footer className="nebula-page-footer">
          <span>XEON HUB V3.0</span><i /><span>ЛОКАЛЬНАЯ СЕССИЯ · ДАННЫЕ НЕ ПОКИДАЮТ УСТРОЙСТВО</span>
        </footer>
      </motion.div>
    </div>
  );
}
