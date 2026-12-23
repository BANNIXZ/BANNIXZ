import { useCallback, useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import { MotionConfig } from "framer-motion";

import { allNavItems, pageInfo } from "./config/navigation";
import { useAppearance } from "./hooks/useAppearance";
import {
  useSystemMetrics,
  type MetricsRefreshMode,
} from "./hooks/useSystemMetrics";

import { Sidebar } from "./components/layout/Sidebar";
import { Topbar } from "./components/layout/Topbar";
import { PageContent } from "./components/layout/PageContent";
import { SearchAndNotifications } from "./components/overlays/SearchAndNotifications";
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

function App() {
  const [activePage, setActivePage] = useState<PageId>(() => {
    try {
      const rememberLastPage = localStorage.getItem("xeon-remember-last-page") === "true";
      const savedPage = localStorage.getItem("xeon-last-page");
      return rememberLastPage && savedPage && Object.prototype.hasOwnProperty.call(pageInfo, savedPage)
        ? savedPage as PageId
        : "dashboard";
    } catch {
      return "dashboard";
    }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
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

  // Смена режима применяется синхронно: карточка, CSS и localStorage
  // получают новое значение в одном пользовательском действии.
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
      localStorage.setItem("xeon-nebula-v2-sidebar-compact", String(sidebarCompact));
    } catch {
      // Продолжаем работу, даже если локальное хранилище недоступно.
    }
  }, [sidebarCompact]);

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
      localStorage.setItem(
        "xeon-metrics-refresh-mode",
        metricsRefreshMode
      );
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

      if (
        (event.ctrlKey || event.metaKey) &&
        event.key === ","
      ) {
        event.preventDefault();
        setActivePage("settings");
        setSearchOpen(false);
        setNotificationsOpen(false);
        setSearchQuery("");
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setSearchOpen((open) => !open);
        setNotificationsOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openPage = useCallback((page: PageId) => {
    setActivePage(page);
    setSearchOpen(false);
    setNotificationsOpen(false);
    setSearchQuery("");
  }, []);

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

  // Намеренно не мемоизируем этот объект: SettingsPage обёрнута в memo,
  // и старый объект props не должен удерживать предыдущий профиль.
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
              ? { duration: 0.20, ease: [0.22, 1, 0.36, 1] }
              : {
                  duration: performanceMode === "ultra" ? 0.30 : 0.26,
                  ease: [0.22, 1, 0.36, 1],
                }
      }
    >
      <div className={`app-shell ${sidebarCompact ? "sidebar-compact" : ""}`}>
        {splashVisible && (
          <SplashScreen
            mode={performanceMode}
            onComplete={finishSplash}
          />
        )}

        <Sidebar
          activePage={activePage}
          sidebarCompact={sidebarCompact}
          onToggleCompact={toggleSidebarCompact}
          onNavigate={openPage}
        />

        <main className="main-area">
          <Topbar
            title={currentPage.title}
            notificationsOpen={notificationsOpen}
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
