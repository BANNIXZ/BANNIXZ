
import { useCallback, useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";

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

import type { PageId } from "./types";
import { SplashScreen } from "./components/layout/SplashScreen";

export type PerformanceMode = "ultra" | "high" | "balanced" | "low";
function readPerformanceMode(): PerformanceMode {
  try { const saved = localStorage.getItem("xeon-performance-mode"); if (saved === "ultra" || saved === "high" || saved === "balanced" || saved === "low") return saved; } catch { /* localStorage недоступен */ }
  return "high";
}

function App() {
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [sidebarCompact, setSidebarCompact] = useState(false);
  const [performanceMode, setPerformanceMode] = useState<PerformanceMode>(readPerformanceMode);
  const [splashVisible, setSplashVisible] = useState(() => readPerformanceMode() !== "low");

  // Профиль частоты обновления мониторинга
  const [metricsRefreshMode, setMetricsRefreshMode] =
    useState<MetricsRefreshMode>(() => {
      const saved = localStorage.getItem("xeon-metrics-refresh-mode");

      return saved === "economy" ||
        saved === "standard" ||
        saved === "fast" ||
        saved === "maximum"
        ? saved
        : "standard";
    });

  const appearance = useAppearance();

  useEffect(() => {
    document.documentElement.dataset.perf = performanceMode;
    try { localStorage.setItem("xeon-performance-mode", performanceMode); } catch { /* localStorage недоступен */ }
    if (performanceMode === "low") setSplashVisible(false);
  }, [performanceMode]);

  // Получение показателей системы
  const { metrics, error: metricsError } =
    useSystemMetrics(metricsRefreshMode);

  const currentPage = pageInfo[activePage];

  // Поиск по разделам приложения
  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return allNavItems.filter((item) =>
      `${item.label} ${item.description}`.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  const ActivePageIcon =
    allNavItems.find((item) => item.id === activePage)?.icon ??
    allNavItems[0].icon;

  // Сохранение выбранного профиля
  useEffect(() => {
    localStorage.setItem(
      "xeon-metrics-refresh-mode",
      metricsRefreshMode
    );
  }, [metricsRefreshMode]);

  // Горячие клавиши
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotificationsOpen(false);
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

  // Переход между страницами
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

  const handleSearchKeyDown = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      openFirstSearchResult();
    }
  }, [openFirstSearchResult]);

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

  const appearanceProps = useMemo(() => ({
    ...appearance,
    metricsRefreshMode,
    setMetricsRefreshMode,
    performanceMode,
    setPerformanceMode,
  }), [appearance.theme, appearance.setTheme, appearance.accent, appearance.setAccent, appearance.font, appearance.setFont, appearance.textScale, appearance.setTextScale, appearance.rainbowAccent, appearance.setRainbowAccent, metricsRefreshMode, setMetricsRefreshMode]);

  return (
    <div className={`app-shell ${sidebarCompact ? "sidebar-compact" : ""}`}>
      {splashVisible && <SplashScreen mode={performanceMode} onComplete={finishSplash} />}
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
  );
}

export default App;
