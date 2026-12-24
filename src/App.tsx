import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { MotionConfig } from "framer-motion";

import {
  allNavItems,
  pageInfo,
  type MonitoringSectionKey,
  type SidebarNavItem,
} from "./config/navigation";
import { useAppearance } from "./hooks/useAppearance";
import {
  useSystemMetrics,
  type MetricsRefreshMode,
} from "./hooks/useSystemMetrics";

import { Sidebar } from "./components/layout/Sidebar";
import { Topbar } from "./components/layout/Topbar";
import { PageContent } from "./components/layout/PageContent";
import { SearchAndNotifications } from "./components/overlays/SearchAndNotifications";
import { SnowfallOverlay } from "./components/overlays/SnowfallOverlay";
import { SplashScreen } from "./components/layout/SplashScreen";

import type { PageId } from "./types";

export type PerformanceMode = "ultra" | "high" | "balanced" | "low";

function readPerformanceMode(): PerformanceMode {
  try {
    const saved = localStorage.getItem("xeon-performance-mode");
    if (
      saved === "ultra" ||
      saved === "high" ||
      saved === "balanced" ||
      saved === "low"
    ) {
      return saved;
    }
  } catch {
    // localStorage может быть недоступен.
  }

  return "high";
}

function readSnowPreference(): boolean {
  try {
    return localStorage.getItem("xeon-snow-enabled") === "true";
  } catch {
    return false;
  }
}

function resolveSidebarId(
  page: PageId,
  monitoringSection: MonitoringSectionKey
): SidebarNavItem["id"] {
  if (page === "dashboard") return "dashboard";
  if (page === "monitoring") {
    return monitoringSection === "DISK" || monitoringSection === "NET"
      ? "storage-net"
      : "compute";
  }
  if (page === "settings") return "settings";
  return "dashboard";
}

function App() {
  const [activePage, setActivePage] = useState<PageId>(() => {
    try {
      const rememberLastPage =
        localStorage.getItem("xeon-remember-last-page") === "true";
      const savedPage = localStorage.getItem("xeon-last-page");
      return rememberLastPage &&
        savedPage &&
        Object.prototype.hasOwnProperty.call(pageInfo, savedPage)
        ? (savedPage as PageId)
        : "dashboard";
    } catch {
      return "dashboard";
    }
  });

  const [monitoringSection, setMonitoringSection] =
    useState<MonitoringSectionKey>("CPU");
  const [activeSidebarId, setActiveSidebarId] = useState<SidebarNavItem["id"]>(
    () => resolveSidebarId(activePage, "CPU")
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [reportExported, setReportExported] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(readSnowPreference);
  const reportTimerRef = useRef<number | null>(null);

  const [sidebarCompact, setSidebarCompact] = useState(() => {
    try {
      return localStorage.getItem("xeon-nebula-v2-sidebar-compact") === "true";
    } catch {
      return false;
    }
  });

  const [performanceMode, setPerformanceMode] =
    useState<PerformanceMode>(readPerformanceMode);
  const [splashVisible, setSplashVisible] = useState(() => {
    try {
      return localStorage.getItem("xeon-show-startup-screen") !== "false";
    } catch {
      return true;
    }
  });

  const [metricsRefreshMode, setMetricsRefreshMode] =
    useState<MetricsRefreshMode>(() => {
      try {
        const saved = localStorage.getItem("xeon-metrics-refresh-mode");
        return saved === "economy" ||
          saved === "standard" ||
          saved === "fast" ||
          saved === "maximum"
          ? saved
          : "standard";
      } catch {
        return "standard";
      }
    });

  const appearance = useAppearance();

  const applyPerformanceMode = useCallback((mode: PerformanceMode) => {
    document.documentElement.dataset.perf = mode;

    try {
      localStorage.setItem("xeon-performance-mode", mode);
    } catch {
      // Продолжаем работу, даже если localStorage недоступен.
    }

    setPerformanceMode(mode);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.perf = performanceMode;

    try {
      localStorage.setItem("xeon-performance-mode", performanceMode);
    } catch {
      // localStorage может быть недоступен.
    }
  }, [performanceMode]);

  useEffect(() => {
    try {
      localStorage.setItem("xeon-snow-enabled", String(snowEnabled));
    } catch {
      // Продолжаем работу, даже если localStorage недоступен.
    }
  }, [snowEnabled]);

  useEffect(() => {
    try {
      if (appearance.rememberLastPage) {
        localStorage.setItem("xeon-last-page", activePage);
      } else {
        localStorage.removeItem("xeon-last-page");
      }
    } catch {
      // Продолжаем работу, даже если локальное хранилище недоступно.
    }
  }, [activePage, appearance.rememberLastPage]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "xeon-nebula-v2-sidebar-compact",
        String(sidebarCompact)
      );
    } catch {
      // Продолжаем работу, даже если локальное хранилище недоступно.
    }
  }, [sidebarCompact]);

  useEffect(() => {
    return () => {
      if (reportTimerRef.current !== null) {
        window.clearTimeout(reportTimerRef.current);
      }
    };
  }, []);

  const { metrics, error: metricsError } =
    useSystemMetrics(metricsRefreshMode);

  const currentPage = pageInfo[activePage];

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return allNavItems.filter((item) =>
      `${item.label} ${item.description}`.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  const ActivePageIcon =
    allNavItems.find((item) => item.id === activePage)?.icon ??
    allNavItems[0].icon;

  useEffect(() => {
    try {
      localStorage.setItem("xeon-metrics-refresh-mode", metricsRefreshMode);
    } catch {
      // localStorage может быть недоступен.
    }
  }, [metricsRefreshMode]);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotificationsOpen(false);
      }

      if ((event.ctrlKey || event.metaKey) && event.key === ",") {
        event.preventDefault();
        setActivePage("settings");
        setActiveSidebarId("settings");
        setSearchOpen(false);
        setNotificationsOpen(false);
        setSearchQuery("");
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
        setNotificationsOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openPage = useCallback(
    (page: PageId, section?: MonitoringSectionKey) => {
      const nextSection = section ?? monitoringSection;
      if (section) {
        setMonitoringSection(section);
      }
      setActivePage(page);
      setActiveSidebarId(resolveSidebarId(page, nextSection));
      setSearchOpen(false);
      setNotificationsOpen(false);
      setSearchQuery("");
    },
    [monitoringSection]
  );

  const handleSidebarSelect = useCallback((item: SidebarNavItem) => {
    if (item.monitoringSection) {
      setMonitoringSection(item.monitoringSection);
    }
    setActivePage(item.page);
    setActiveSidebarId(item.id);
    setSearchOpen(false);
    setNotificationsOpen(false);
    setSearchQuery("");

    window.setTimeout(() => {
      if (item.scrollTargetId && item.scrollTargetId !== "settings-top") {
        const target = document.getElementById(item.scrollTargetId);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 60);
  }, []);

  const handleExportReport = useCallback(() => {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;

    const reportPayload = {
      application: "BANNIXZ HUB",
      version: "3.0",
      generatedAt: now.toISOString(),
      performanceMode,
      metricsRefreshMode,
      metricsError,
      metrics,
    };

    const json = JSON.stringify(reportPayload, null, 2);

    try {
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bannixz-hub-telemetry-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Если скачивание файла заблокировано, пробуем скопировать в буфер обмена.
    }

    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(json).catch(() => {});
    }

    setReportExported(true);
    if (reportTimerRef.current !== null) {
      window.clearTimeout(reportTimerRef.current);
    }
    reportTimerRef.current = window.setTimeout(() => {
      setReportExported(false);
    }, 2400);
  }, [metrics, metricsError, metricsRefreshMode, performanceMode]);

  const openFirstSearchResult = useCallback(() => {
    if (searchResults.length > 0) {
      openPage(searchResults[0].id);
    }
  }, [openPage, searchResults]);

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        openFirstSearchResult();
      }
    },
    [openFirstSearchResult]
  );

  const toggleSidebarCompact = useCallback(() => {
    setSidebarCompact((value) => !value);
  }, []);

  const toggleSnow = useCallback(() => {
    setSnowEnabled((value) => !value);
  }, []);

  const openSearch = useCallback(() => {
    setSearchOpen(true);
    setNotificationsOpen(false);
  }, []);

  const toggleNotifications = useCallback(() => {
    setNotificationsOpen((open) => !open);
    setSearchOpen(false);
  }, []);

  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const finishSplash = useCallback(() => setSplashVisible(false), []);

  const appearanceProps = {
    ...appearance,
    metricsRefreshMode,
    setMetricsRefreshMode,
    performanceMode,
    setPerformanceMode: applyPerformanceMode,
    sidebarCompact,
    setSidebarCompact,
  };

  return (
    <MotionConfig
      reducedMotion={
        performanceMode === "low" || appearance.motionStyle === "reduced"
          ? "always"
          : "never"
      }
      transition={
        performanceMode === "low" || appearance.motionStyle === "reduced"
          ? { duration: 0 }
          : appearance.motionStyle === "precise"
            ? { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
            : performanceMode === "balanced"
              ? { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
              : {
                  duration: performanceMode === "ultra" ? 0.3 : 0.26,
                  ease: [0.22, 1, 0.36, 1],
                }
      }
    >
      <div className={`app-shell ${sidebarCompact ? "sidebar-compact" : ""}`}>
        <div className="nebula-ambient-orbs" aria-hidden="true">
          <div className="nebula-orb nebula-orb-indigo blur-[120px]" />
          <div className="nebula-orb nebula-orb-violet blur-[120px]" />
          <div className="nebula-orb nebula-orb-cyan blur-[120px]" />
        </div>

        <SnowfallOverlay
          enabled={snowEnabled}
          performanceMode={performanceMode}
        />

        {splashVisible && (
          <SplashScreen mode={performanceMode} onComplete={finishSplash} />
        )}

        <Sidebar
          activeSidebarId={activeSidebarId}
          activePage={activePage}
          sidebarCompact={sidebarCompact}
          performanceMode={performanceMode}
          onToggleCompact={toggleSidebarCompact}
          onSelectNav={handleSidebarSelect}
          onNavigate={openPage}
        />

        <main className="main-area">
          <Topbar
            title={currentPage.title}
            activeSidebarId={activeSidebarId}
            activePage={activePage}
            notificationsOpen={notificationsOpen}
            metricsRefreshMode={metricsRefreshMode}
            reportExported={reportExported}
            snowEnabled={snowEnabled}
            performanceMode={performanceMode}
            onSelectNav={handleSidebarSelect}
            onToggleSnow={toggleSnow}
            onRefreshModeChange={setMetricsRefreshMode}
            onExportReport={handleExportReport}
            onSearchClick={openSearch}
            onNotificationsToggle={toggleNotifications}
          />

          <SearchAndNotifications
            searchOpen={searchOpen}
            searchQuery={searchQuery}
            searchResults={searchResults}
            notificationsOpen={notificationsOpen}
            onQueryChange={setSearchQuery}
            onSearchKeyDown={handleSearchKeyDown}
            onNavigate={openPage}
            onCloseSearch={closeSearch}
          />

          <PageContent
            performanceMode={performanceMode}
            activePage={activePage}
            currentPage={currentPage}
            activePageIcon={ActivePageIcon}
            monitoringSection={monitoringSection}
            onNavigate={openPage}
            appearance={appearanceProps}
            metrics={metrics}
            metricsError={metricsError}
          />
        </main>
      </div>
    </MotionConfig>
  );
}

export default App;