import { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronDown,
  ArrowRight,
  ArrowUpRight,
  Database,
  Thermometer,
} from "lucide-react";

import { quickModules, systemCards } from "../config/modules";
import type { PageId } from "../types";
import type { SystemMetrics } from "../hooks/useSystemMetrics";
import { HardwareDetails } from "../components/HardwareDetails";
import { APP_VERSION } from "../config/releases";

type Props = {
  onNavigate: (page: PageId) => void;
  metrics: SystemMetrics | null;
};

function formatGB(bytes: number) {
  return (bytes / 1024 ** 3).toFixed(2);
}

function formatMBps(bytesPerSecond: number) {
  return (bytesPerSecond / 1024 ** 2).toFixed(2);
}

export function DashboardPage({ onNavigate, metrics }: Props) {
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const toggleCard = (short: string) => {
    setExpandedCards((current) => ({ ...current, [short]: !current[short] }));
  };

  return (
    <>
      <section className="welcome-banner dashboard-hero">
        <div className="banner-content">
          <span className="banner-tag">
            <i className="dashboard-live-dot" />
            SYSTEM OVERVIEW
          </span>
          <h2>Всё о системе.<br /><span>В одном месте.</span></h2>
          <p>Сводка компонентов, загрузка ресурсов и быстрый переход к подробным показателям.</p>
          <button className="primary-button" onClick={() => onNavigate("monitoring")}>
            Открыть мониторинг
            <ArrowUpRight size={17} />
          </button>
        </div>
        <div className="dashboard-hero-mark" aria-hidden="true">
          <div className="dashboard-hero-grid" />
          <span className="dashboard-hero-x">X</span>
          <div className="dashboard-hero-version">
            <small>APP VERSION</small>
            <strong>V{APP_VERSION}</strong>
          </div>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <span className="section-kicker">ОБЗОР СИСТЕМЫ</span>
          <h3>Состояние системы</h3>
        </div>
        <button className="text-button" onClick={() => onNavigate("monitoring")}>
          Все показатели
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="system-grid">
        {systemCards.map((card) => {
          const Icon = card.icon;
          const isCpu = card.short === "CPU";
          const isBoard = card.short === "BOARD";
          const isRam = card.short === "RAM";
          const isDisk = card.short === "DISK";
          const isGpu = card.short === "GPU";
          const isNetwork = card.short === "NET";

          let value = "—";
          let unit = card.short;
          let detail = card.detail;
          let status = "ОЖИДАНИЕ";

          if (isCpu && metrics?.cpu_usage_percent != null) {
            value = `${metrics.cpu_usage_percent.toFixed(1)}%`;
            detail = "Загрузка процессора";
            status = "АКТИВЕН";
          } else if (isCpu && metrics) {
            status = "СБОР ДАННЫХ";
            detail = "Ожидание замера";
          }

          if (isRam && metrics?.ram_usage_percent != null) {
            value = `${metrics.ram_usage_percent.toFixed(1)}%`;
            detail = `${formatGB(metrics.ram_used_bytes)} / ${formatGB(metrics.ram_total_bytes)} ГБ занято`;
            status = "АКТИВЕН";
          }

          if (isBoard && metrics) {
            const temperatures = metrics.motherboard_temperatures_celsius;
            const fans = metrics.motherboard_fan_speeds_rpm;
            const voltages = metrics.motherboard_voltages_v;
            const maximumTemperature = temperatures.length
              ? Math.max(...temperatures.map((sensor) => sensor.value))
              : null;
            const sensorsCount = temperatures.length + fans.length + voltages.length;
            value = maximumTemperature === null
              ? `${sensorsCount}`
              : maximumTemperature.toFixed(1);
            unit = maximumTemperature === null ? "ДАТЧИКОВ" : "°C";
            detail = `${temperatures.length} температур · ${fans.length} вентиляторов · ${voltages.length} напряжений`;
            status = sensorsCount > 0 ? "АКТИВЕН" : "НЕТ ДАННЫХ";
          }

          if (isDisk && metrics?.disk_valid && metrics.disk_usage_percent != null) {
            value = `${metrics.disk_usage_percent.toFixed(1)}%`;
            detail = `Свободно ${formatGB(metrics.disk_free_bytes)} ГБ`;
            if (metrics.disk_read_bytes_per_sec != null && metrics.disk_write_bytes_per_sec != null) {
              detail += ` · Чт ${formatMBps(metrics.disk_read_bytes_per_sec)} / Зап ${formatMBps(metrics.disk_write_bytes_per_sec)} МБ/с`;
            }
            status = "АКТИВЕН";
          } else if (isDisk && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "Диск не отвечает";
          }

          if (isGpu && metrics?.gpu_usage_valid && metrics.gpu_usage_percent != null) {
            value = `${metrics.gpu_usage_percent.toFixed(1)}%`;
            const gpuName = (metrics.gpu_name || "Видеокарта").replace(/^NVIDIA\\s+/i, "");
            detail = gpuName;
            if (metrics.gpu_memory_valid && metrics.gpu_dedicated_memory_total_bytes > 0) {
              detail += ` · Видеопамять ${formatGB(metrics.gpu_dedicated_memory_used_bytes)} / ${formatGB(metrics.gpu_dedicated_memory_total_bytes)} ГБ`;
            }
            status = "АКТИВЕН";
          } else if (isGpu && metrics?.gpu_valid) {
            detail = (metrics.gpu_name || "Видеокарта").replace(/^NVIDIA\\s+/i, "");
            status = "ОБНАРУЖЕН";
          } else if (isGpu && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "Видеокарта не обнаружена";
          }

          if (isNetwork && metrics?.network_speed_valid &&
              metrics.network_download_bytes_per_sec != null &&
              metrics.network_upload_bytes_per_sec != null) {
            value = formatMBps(metrics.network_download_bytes_per_sec);
            unit = "МБ/с";
            detail = `↓ ${formatMBps(metrics.network_download_bytes_per_sec)} / ↑ ${formatMBps(metrics.network_upload_bytes_per_sec)} МБ/с`;
            status = "АКТИВЕН";
          } else if (isNetwork && metrics?.network_valid) {
            detail = "Ожидание замера скорости";
            status = "СБОР ДАННЫХ";
          } else if (isNetwork && metrics) {
            status = "НЕТ СОЕДИНЕНИЯ";
            detail = "Адаптер не обнаружен";
          }

          const temperature = isCpu
            ? metrics?.cpu_temperature_celsius ?? null
            : isDisk
              ? metrics?.disk_temperature_celsius ?? null
              : isGpu
                ? metrics?.gpu_temperature_celsius ?? null
                : null;

          return (
            <div
              className={`system-card ${expandedCards[card.short] ? "is-expanded" : ""}`}
              role="button"
              tabIndex={0}
              aria-expanded={Boolean(expandedCards[card.short])}
              aria-controls={`dashboard-details-${card.short.toLowerCase()}`}
              onClick={() => toggleCard(card.short)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggleCard(card.short);
                }
              }}
              key={card.short}
            >
              <div className="system-card-top">
                <div className="system-icon"><Icon size={20} /></div>
                <div className="system-card-controls">
                  <span className="sensor-pending">{status}</span>
                  <span className="system-card-expand" aria-hidden="true"><ChevronDown size={16} /></span>
                </div>
              </div>

              <div className="system-card-name">{card.name}</div>
              <div className="system-card-value">
                {value} <small>{unit}</small>
              </div>
              <div className="system-card-bottom">
                <span className="pending-dot" />
                <span>{detail}</span>
              </div>

              {(isCpu || isDisk || isGpu) && (
                <div
                  className={`system-card-temperature ${temperature !== null ? "is-available" : "is-unavailable"}`}
                  aria-label={isCpu ? "Температура процессора" : isDisk ? "Температура диска" : "Температура видеокарты"}
                >
                  <Thermometer size={14} />
                  <span>{isCpu ? "Температура процессора" : isDisk ? "Температура диска" : "Температура видеокарты"}</span>
                  <strong>{temperature !== null ? `${temperature.toFixed(0)}°C` : "НЕТ ДАННЫХ"}</strong>
                </div>
              )}

              <motion.div
                id={`dashboard-details-${card.short.toLowerCase()}`}
                className="system-card-expanded-shell"
                initial={false}
                animate={{
                  height: expandedCards[card.short] ? "auto" : 0,
                  opacity: expandedCards[card.short] ? 1 : 0,
                  marginTop: expandedCards[card.short] ? 12 : 0,
                }}
                transition={{
                  height: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                  opacity: { duration: expandedCards[card.short] ? 0.16 : 0.12, ease: "easeOut" },
                  marginTop: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                }}
                style={{
                  display: "block",
                  width: "100%",
                  minWidth: 0,
                  flex: "0 0 auto",
                  minHeight: 0,
                  overflow: "hidden",
                  pointerEvents: expandedCards[card.short] ? "auto" : "none",
                }}
                aria-hidden={!expandedCards[card.short]}
              >
                <div className="system-card-expanded-clip">
                  <div className="system-card-expanded">
                    <HardwareDetails
                      kind={card.short as "CPU" | "RAM" | "GPU" | "DISK" | "NET" | "BOARD"}
                      metrics={metrics}
                    />
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })}
      </div>

      <div className="section-heading">
        <div>
          <span className="section-kicker">РАБОЧЕЕ ПРОСТРАНСТВО</span>
          <h3>Модули и инструменты</h3>
        </div>
        <span className="module-count">04 / 10 МОДУЛЕЙ</span>
      </div>

      <div className="module-grid">
        {quickModules.map((module, index) => {
          const Icon = module.icon;
          return (
            <motion.button
              className="module-card"
              key={module.id}
              onClick={() => onNavigate(module.id)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
            >
              <div className={`module-icon ${module.color}`}><Icon size={22} /></div>
              <div className="module-copy">
                <strong>{module.name}</strong>
                <span>{module.desc}</span>
                <small>{module.state}</small>
              </div>
              <ArrowUpRight size={18} className="module-arrow" />
            </motion.button>
          );
        })}
      </div>

      <section className="foundation-strip">
        <div className="foundation-icon"><Database size={20} /></div>
        <div className="foundation-copy">
          <strong>Основа XEON HUB</strong>
          <span>Локальный Rust Core и нативный движок мониторинга.</span>
        </div>
        <span className="foundation-status"><i /> В РАБОТЕ</span>
      </section>
    </>
  );
}
