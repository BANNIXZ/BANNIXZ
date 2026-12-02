
import { useEffect, useMemo, useState } from "react";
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

function App() {
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [sidebarCompact, setSidebarCompact] = useState(false);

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
  const openPage = (page: PageId) => {
    setActivePage(page);
    setSearchOpen(false);
    setNotificationsOpen(false);
    setSearchQuery("");
  };

  const openFirstSearchResult = () => {
    if (searchResults.length > 0) {
      openPage(searchResults[0].id);
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      openFirstSearchResult();
    }
  };

  return (
    <div className={`app-shell ${sidebarCompact ? "sidebar-compact" : ""}`}>
      <Sidebar
        activePage={activePage}
        sidebarCompact={sidebarCompact}
        onToggleCompact={() => setSidebarCompact((value) => !value)}
        onNavigate={openPage}
      />

      <main className="main-area">
        <Topbar
          title={currentPage.title}
          notificationsOpen={notificationsOpen}
          onSearchClick={() => {
            setSearchOpen(true);
            setNotificationsOpen(false);
          }}
          onNotificationsToggle={() => {
            setNotificationsOpen((open) => !open);
            setSearchOpen(false);
          }}
        />

        <SearchAndNotifications
          searchOpen={searchOpen}
          searchQuery={searchQuery}
          searchResults={searchResults}
          notificationsOpen={notificationsOpen}
          onQueryChange={setSearchQuery}
          onSearchKeyDown={handleSearchKeyDown}
          onNavigate={openPage}
          onCloseSearch={() => setSearchOpen(false)}
        />

        <PageContent
          activePage={activePage}
          currentPage={currentPage}
          activePageIcon={ActivePageIcon}
          onNavigate={openPage}
          appearance={{
            ...appearance,
            metricsRefreshMode,
            setMetricsRefreshMode,
          }}
          metrics={metrics}
          metricsError={metricsError}
        />
      </main>
    </div>
  );
}

export default App;
