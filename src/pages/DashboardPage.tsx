
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Database,
  Sparkles,
  Thermometer,
} from "lucide-react";

import { quickModules, systemCards } from "../config/modules";
import type { PageId } from "../types";
import type { SystemMetrics } from "../hooks/useSystemMetrics";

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
  const openPage = onNavigate;

  return (
    <>
      <section className="welcome-banner">
        <div className="banner-grid" />
        <div className="banner-glow" />

        <div className="banner-content">
          <div className="banner-tag">
            <Sparkles size={14} />
            ПЕРСОНАЛЬНЫЙ ЦЕНТР УПРАВЛЕНИЯ
          </div>

          <h2>
            Одна система.
            <br />
            <span>Полный контроль.</span>
          </h2>

          <p>
            Мониторинг, инструменты и интеллектуальные функции
            <br className="desktop-break" /> в едином пространстве
            для твоего компьютера.
          </p>

          <button
            className="primary-button"
            onClick={() => openPage("monitoring")}
          >
            Изучить мониторинг
            <ArrowUpRight size={18} />
          </button>
        </div>

        <div className="banner-art" aria-hidden="true">
          <div className="banner-ring ring-one" />
          <div className="banner-ring ring-two" />
          <div className="banner-ring ring-three" />
          <div className="core-glow" />
          <div className="core-logo">X</div>
          <div className="orbit-label label-top">СИСТЕМА</div>
          <div className="orbit-label label-bottom">УПРАВЛЕНИЕ</div>
        </div>

        <div className="banner-index">
          <span>01</span> / 04
        </div>

        <div className="banner-rainbow" />
      </section>

      <div className="section-heading">
        <div>
          <span className="section-kicker">ОБЗОР СИСТЕМЫ</span>
          <h3>Состояние системы</h3>
        </div>

        <button
          className="text-button"
          onClick={() => openPage("monitoring")}
        >
          Все показатели
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="system-grid">
        {systemCards.map((card, index) => {
          const Icon = card.icon;

          const isCpu = card.short === "CPU";
          const isRam = card.short === "RAM";
          const isDisk = card.short === "DISK";
          const isGpu = card.short === "GPU";
          const isNetwork = card.short === "NET";

          let value = "—";
          let detail = card.detail;
          let status = "ОЖИДАНИЕ";

          // CPU
          if (isCpu && metrics?.cpu_usage_percent != null) {
            value = `${metrics.cpu_usage_percent.toFixed(1)}%`;
            detail = "Текущая загрузка процессора";


            status = "АКТИВЕН";
          } else if (isCpu && metrics) {
            status = "СБОР ДАННЫХ";
            detail = "Ожидание следующего замера CPU";
          }

          // RAM
          if (isRam && metrics?.ram_usage_percent != null) {
            value = `${metrics.ram_usage_percent.toFixed(1)}%`;

            detail =
              `Занято ${formatGB(metrics.ram_used_bytes)} / ` +
              `${formatGB(metrics.ram_total_bytes)} ГБ`;

            status = "АКТИВЕН";
          }

          // DISK
          if (isDisk && metrics?.disk_valid && metrics.disk_usage_percent != null) {
            value = `${metrics.disk_usage_percent.toFixed(1)}%`;

            detail =
              `Свободно ${formatGB(metrics.disk_free_bytes)} / ` +
              `${formatGB(metrics.disk_total_bytes)} ГБ`;

            if (metrics.disk_read_bytes_per_sec != null &&
                metrics.disk_write_bytes_per_sec != null) {
              detail +=
                ` · Чт ${formatMBps(metrics.disk_read_bytes_per_sec)} / ` +
                `Зап ${formatMBps(metrics.disk_write_bytes_per_sec)} MB/s`;
            }


            status = "АКТИВЕН";
          } else if (isDisk && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "Не удалось получить данные системного тома";
          }

          // GPU
          if (isGpu && metrics?.gpu_usage_valid &&
              metrics.gpu_usage_percent != null) {
            value = `${metrics.gpu_usage_percent.toFixed(1)}%`;
            detail = metrics.gpu_name || "Видеокарта";

            if (metrics.gpu_memory_valid &&
                metrics.gpu_dedicated_memory_total_bytes > 0) {
              detail +=
                ` · VRAM ${formatGB(metrics.gpu_dedicated_memory_used_bytes)} / ` +
                `${formatGB(metrics.gpu_dedicated_memory_total_bytes)} ГБ`;
            }

            if (metrics.gpu_temperature_celsius != null) {
              detail +=
                ` · ${metrics.gpu_temperature_celsius.toFixed(0)}°C`;
            }

            status = "АКТИВЕН";
          } else if (isGpu && metrics?.gpu_valid) {
            detail = metrics.gpu_name || "Видеокарта обнаружена";
            status = "ОБНАРУЖЕН";
          } else if (isGpu && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "GPU или счётчики не обнаружены";
          }

          // NETWORK
          if (isNetwork && metrics?.network_speed_valid &&
              metrics.network_download_bytes_per_sec != null &&
              metrics.network_upload_bytes_per_sec != null) {
            value =
              `${formatMBps(metrics.network_download_bytes_per_sec)} MB/s`;

            detail =
              `↓ ${formatMBps(metrics.network_download_bytes_per_sec)} MB/s · ` +
              `↑ ${formatMBps(metrics.network_upload_bytes_per_sec)} MB/s`;

            status = "АКТИВЕН";
          } else if (isNetwork && metrics?.network_valid) {
            detail = "Подключение обнаружено · ожидание замера скорости";

            status = "СБОР ДАННЫХ";
          } else if (isNetwork && metrics) {
            status = "НЕТ СОЕДИНЕНИЯ";
            detail = "Активный сетевой адаптер не обнаружен";
          }

          const temperature = isCpu
            ? metrics?.cpu_temperature_celsius ?? null
            : isDisk
              ? metrics?.disk_temperature_celsius ?? null
              : null;

          return (
            <motion.div
              className="system-card"
              key={card.short}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.06 }}
            >
              <div className="system-card-top">
                <div className="system-icon">
                  <Icon size={20} />
                </div>

                <span className="sensor-pending">{status}</span>
              </div>

              <div className="system-card-name">{card.name}</div>

              <div className="system-card-value">
                {value} <small>{card.short}</small>
              </div>

              <div className="system-card-bottom">
                <span className="pending-dot" />
                {detail}
              </div>

              {(isCpu || isDisk) && (
                <div
                  className={`system-card-temperature ${temperature !== null ? "is-available" : "is-unavailable"}`}
                  aria-label={isCpu ? "Температура процессора" : "Температура диска"}
                >
                  <Thermometer size={14} />
                  <span>{isCpu ? "Температура CPU" : "Температура диска"}</span>
                  <strong>
                    {temperature !== null
                      ? `${temperature.toFixed(0)}°C`
                      : "НЕТ ДАННЫХ"}
                  </strong>
                </div>
              )}
            </motion.div>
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
              onClick={() => openPage(module.id)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div className={`module-icon ${module.color}`}>
                <Icon size={22} />
              </div>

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
        <div className="foundation-icon">
          <Database size={20} />
        </div>

        <div className="foundation-copy">
          <strong>Фундамент XEON HUB</strong>
          <span>
            Развитие локального Rust Core, SQLite и нативного
            движка системного мониторинга на C++.
          </span>
        </div>

        <span className="foundation-status">
          <i />
          В РАБОТЕ
        </span>
      </section>
    </>
  );
}
