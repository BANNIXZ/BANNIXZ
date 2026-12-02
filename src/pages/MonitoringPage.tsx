
import { Gauge, Terminal } from "lucide-react";
import { systemCards } from "../config/modules";
import type { SystemMetrics } from "../hooks/useSystemMetrics";

type Props = {
  metrics: SystemMetrics | null;
  metricsError: string | null;
};

function formatGB(bytes: number) {
  return (bytes / 1024 ** 3).toFixed(2);
}

function formatMBps(bytesPerSecond: number) {
  return (bytesPerSecond / 1024 ** 2).toFixed(2);
}

function temperatureText(value: number | null, label: string) {
  return value !== null
    ? `${label}: ${value.toFixed(0)}°C`
    : "";
}

export function MonitoringPage({ metrics, metricsError }: Props) {
  return (
    <>
      <div className="section-heading">
        <div>
          <span className="section-kicker">СИСТЕМНЫЙ МОНИТОРИНГ</span>
          <h3>Показатели оборудования</h3>
        </div>
      </div>

      <div className="system-grid">
        {systemCards.map((card) => {
          const Icon = card.icon;

          const isCpu = card.short === "CPU";
          const isRam = card.short === "RAM";
          const isDisk = card.short === "DISK";
          const isGpu = card.short === "GPU";
          const isNetwork = card.short === "NET";

          const cpuAvailable =
            metrics?.cpu_usage_percent !== null &&
            metrics?.cpu_usage_percent !== undefined;

          const ramAvailable =
            metrics?.ram_usage_percent !== null &&
            metrics?.ram_usage_percent !== undefined;

          const diskAvailable =
            metrics?.disk_valid === true &&
            metrics.disk_usage_percent !== null;

          const gpuAvailable =
            metrics?.gpu_usage_valid === true &&
            metrics.gpu_usage_percent !== null;

          const gpuDetected = metrics?.gpu_valid === true;

          const networkAvailable =
            metrics?.network_valid === true;

          const networkSpeedAvailable =
            metrics?.network_speed_valid === true &&
            metrics.network_download_bytes_per_sec !== null &&
            metrics.network_upload_bytes_per_sec !== null;

          let value = "—";
          let detail = card.detail;
          let status = "ОЖИДАНИЕ";

          // ========================================
          // CPU
          // ========================================

          if (isCpu && cpuAvailable) {
            value = `${metrics!.cpu_usage_percent!.toFixed(1)}%`;

            detail = "Текущая загрузка процессора";

            const temperature = temperatureText(
              metrics!.cpu_temperature_celsius,
              "Температура"
            );

            if (temperature) {
              detail += ` · ${temperature}`;
            }

            status = "АКТИВЕН";
          } else if (isCpu && metrics) {
            status = "СБОР ДАННЫХ";
            detail = "Ожидание следующего замера CPU";
          }

          // ========================================
          // RAM
          // ========================================

          if (isRam && ramAvailable) {
            value = `${metrics!.ram_usage_percent!.toFixed(1)}%`;

            detail =
              `Используется ${formatGB(metrics!.ram_used_bytes)} ГБ из ` +
              `${formatGB(metrics!.ram_total_bytes)} ГБ`;

            const temperature = temperatureText(
              metrics!.ram_temperature_celsius,
              "Температура"
            );

            if (temperature) {
              detail += ` · ${temperature}`;
            }

            status = "АКТИВЕН";
          }

          // ========================================
          // DISK
          // ========================================

          if (isDisk && diskAvailable) {
            value = `${metrics!.disk_usage_percent!.toFixed(1)}%`;

            const readSpeed =
              metrics!.disk_read_bytes_per_sec !== null
                ? formatMBps(metrics!.disk_read_bytes_per_sec)
                : "—";

            const writeSpeed =
              metrics!.disk_write_bytes_per_sec !== null
                ? formatMBps(metrics!.disk_write_bytes_per_sec)
                : "—";

            detail =
              `Свободно ${formatGB(metrics!.disk_free_bytes)} / ` +
              `${formatGB(metrics!.disk_total_bytes)} ГБ · ` +
              `Чт ${readSpeed} / Зап ${writeSpeed} MB/s`;

            const temperature = temperatureText(
              metrics!.disk_temperature_celsius,
              "Температура"
            );

            if (temperature) {
              detail += ` · ${temperature}`;
            }

            status = "АКТИВЕН";
          } else if (isDisk && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "Не удалось получить данные системного тома";
          }

          // ========================================
          // GPU
          // ========================================

          if (isGpu && gpuAvailable) {
            value = `${metrics!.gpu_usage_percent!.toFixed(1)}%`;

            detail = metrics!.gpu_name || "Видеокарта обнаружена";

            if (metrics!.gpu_memory_valid) {
              if (metrics!.gpu_dedicated_memory_total_bytes > 0) {
                detail +=
                  ` · VRAM ${formatGB(metrics!.gpu_dedicated_memory_used_bytes)} / ` +
                  `${formatGB(metrics!.gpu_dedicated_memory_total_bytes)} ГБ`;
              } else {
                detail +=
                  ` · Общая видеопамять ${formatGB(metrics!.gpu_shared_memory_used_bytes)} ГБ`;
              }
            }

            const temperature = temperatureText(
              metrics!.gpu_temperature_celsius,
              "Температура"
            );

            if (temperature) {
              detail += ` · ${temperature}`;
            }

            status = "АКТИВЕН";
          } else if (isGpu && gpuDetected) {
            value = "—";
            detail = metrics!.gpu_name || "Видеокарта обнаружена";
            status = "ОБНАРУЖЕН";
          } else if (isGpu && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "GPU или системные счётчики не обнаружены";
          }

          // ========================================
          // NETWORK
          // ========================================

          if (isNetwork && networkSpeedAvailable) {
            value =
              `${formatMBps(metrics!.network_download_bytes_per_sec!)} MB/s`;

            detail =
              `${metrics!.network_adapter_name || "Сетевой адаптер"} · ` +
              `↓ ${formatMBps(metrics!.network_download_bytes_per_sec!)} / ` +
              `↑ ${formatMBps(metrics!.network_upload_bytes_per_sec!)} MB/s`;

            detail +=
              ` · RX ${formatGB(metrics!.network_received_total_bytes)} / ` +
              `TX ${formatGB(metrics!.network_sent_total_bytes)} ГБ`;

            status = "АКТИВЕН";
          } else if (isNetwork && networkAvailable) {
            value = "—";
            detail =
              `${metrics!.network_adapter_name || "Адаптер обнаружен"} · ` +
              "Ожидание первого замера скорости";

            status = "СБОР ДАННЫХ";
          } else if (isNetwork && metrics) {
            status = "НЕТ СОЕДИНЕНИЯ";
            detail = "Активный физический сетевой адаптер не обнаружен";
          }

          return (
            <div className="system-card" key={card.short}>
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
            </div>
          );
        })}
      </div>

      <div className="placeholder-panel">
        <div className="placeholder-orbit">
          <div className="placeholder-icon">
            <Gauge size={28} />
          </div>
        </div>

        <span className="section-kicker">НАТИВНЫЙ ДВИЖОК XEON</span>

        <h2>Системный мониторинг XEON HUB</h2>

        <p>
          CPU, оперативная память, накопители, сеть и доступные
          показатели видеокарты передаются через C++ DLL
          и Rust Core. Показатели обновляются автоматически.
          Доступность температур зависит от оборудования
          и поддержки датчиков.
        </p>

        {metricsError ? (
          <div className="placeholder-status">
            <span />
            ОШИБКА ПОЛУЧЕНИЯ ДАННЫХ
          </div>
        ) : (
          <div className="placeholder-status">
            <span />
            {metrics
              ? "СИСТЕМНЫЕ ДАННЫЕ ПОЛУЧАЮТСЯ"
              : "ОЖИДАНИЕ ОТВЕТА RUST CORE"}
          </div>
        )}

        {metricsError && (
          <p className="monitoring-error">
            {metricsError}
          </p>
        )}

        <div className="placeholder-footnote">
          <Terminal size={16} />
          ЛОКАЛЬНАЯ ОБРАБОТКА · C++ / RUST
        </div>
      </div>
    </>
  );
}
