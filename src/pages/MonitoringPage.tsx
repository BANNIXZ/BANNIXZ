import { Gauge, Terminal, Thermometer } from "lucide-react";
import { systemCards } from "../config/modules";
import type { SystemMetrics } from "../hooks/useSystemMetrics";

type Props = {
  metrics: SystemMetrics | null;
  metricsError: string | null;
};

function formatGB(bytes: number) {
  return (bytes / 1024 ** 3).toFixed(2);
}

function formatMBps(bytes: number) {
  return (bytes / 1024 ** 2).toFixed(2);
}

function temperatureText(value: number | null, label: string) {
  return value !== null ? `${label}: ${value.toFixed(0)}°C` : "";
}

export function MonitoringPage({ metrics, metricsError }: Props) {
  const cpuAvailable = metrics?.cpu_usage_percent != null;
  const ramAvailable = metrics?.ram_usage_percent != null;
  const diskAvailable =
    metrics?.disk_valid === true &&
    metrics.disk_usage_percent !== null;
  const gpuAvailable =
    metrics?.gpu_usage_valid === true &&
    metrics.gpu_usage_percent !== null;
  const networkAvailable = metrics?.network_valid === true;
  const networkSpeedAvailable =
    metrics?.network_speed_valid === true &&
    metrics.network_download_bytes_per_sec !== null &&
    metrics.network_upload_bytes_per_sec !== null;

  // Температура проверяется отдельно от загрузки CPU/диска.
  // Поэтому датчик продолжает отображаться, даже если другой показатель
  // временно недоступен.
  const cpuTemperature =
    metrics &&
    metrics.cpu_temperature_valid &&
    metrics.cpu_temperature_celsius !== null &&
    Number.isFinite(metrics.cpu_temperature_celsius)
      ? metrics.cpu_temperature_celsius
      : null;

  const diskTemperature =
    metrics &&
    metrics.disk_temperature_valid &&
    metrics.disk_temperature_celsius !== null &&
    Number.isFinite(metrics.disk_temperature_celsius)
      ? metrics.disk_temperature_celsius
      : null;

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

          let value = "—";
          let detail = card.detail;
          let status = "ОЖИДАНИЕ";

          if (isCpu && cpuAvailable) {
            value = `${metrics!.cpu_usage_percent!.toFixed(1)}%`;
            detail = "Текущая загрузка процессора";
            status = "АКТИВЕН";
          } else if (isCpu && metrics) {
            status = "СБОР ДАННЫХ";
            detail = "Ожидание следующего замера CPU";
          }

          if (isRam && ramAvailable) {
            value = `${metrics!.ram_usage_percent!.toFixed(1)}%`;
            detail =
              `Используется ${formatGB(metrics!.ram_used_bytes)} ГБ из ` +
              `${formatGB(metrics!.ram_total_bytes)} ГБ`;
            status = "АКТИВЕН";
          }

          if (isDisk && diskAvailable) {
            value = `${metrics!.disk_usage_percent!.toFixed(1)}%`;

            const read =
              metrics!.disk_read_bytes_per_sec !== null
                ? formatMBps(metrics!.disk_read_bytes_per_sec!)
                : "—";
            const write =
              metrics!.disk_write_bytes_per_sec !== null
                ? formatMBps(metrics!.disk_write_bytes_per_sec!)
                : "—";

            detail =
              `Свободно ${formatGB(metrics!.disk_free_bytes)} / ` +
              `${formatGB(metrics!.disk_total_bytes)} ГБ · ` +
              `Чт ${read} / Зап ${write} MB/s`;

            status = "АКТИВЕН";
          } else if (isDisk && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "Не удалось получить данные системного тома";
          }

          if (isGpu && gpuAvailable) {
            value = `${metrics!.gpu_usage_percent!.toFixed(1)}%`;
            detail = metrics!.gpu_name || "Видеокарта обнаружена";

            if (
              metrics!.gpu_memory_valid &&
              metrics!.gpu_dedicated_memory_total_bytes > 0
            ) {
              detail +=
                ` · VRAM ${formatGB(metrics!.gpu_dedicated_memory_used_bytes)} / ` +
                `${formatGB(metrics!.gpu_dedicated_memory_total_bytes)} ГБ`;
            }

            const temp = temperatureText(
              metrics!.gpu_temperature_celsius,
              "Температура"
            );
            if (temp) detail += ` · ${temp}`;

            status = "АКТИВЕН";
          } else if (isGpu && metrics?.gpu_valid) {
            detail = metrics.gpu_name || "Видеокарта обнаружена";
            status = "ОБНАРУЖЕН";
          } else if (isGpu && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "GPU или системные счётчики не обнаружены";
          }

          if (isNetwork && networkSpeedAvailable) {
            value =
              `${formatMBps(metrics!.network_download_bytes_per_sec!)} MB/s`;
            detail =
              `↓ ${formatMBps(metrics!.network_download_bytes_per_sec!)} MB/s · ` +
              `↑ ${formatMBps(metrics!.network_upload_bytes_per_sec!)} MB/s`;
            detail +=
              ` · RX ${formatGB(metrics!.network_received_total_bytes)} / ` +
              `TX ${formatGB(metrics!.network_sent_total_bytes)} ГБ`;
            status = "АКТИВЕН";
          } else if (isNetwork && networkAvailable) {
            detail = "Подключение обнаружено · ожидание замера скорости";
            status = "СБОР ДАННЫХ";
          } else if (isNetwork && metrics) {
            status = "НЕТ СОЕДИНЕНИЯ";
            detail = "Активный физический сетевой адаптер не обнаружен";
          }

          const temperature =
            isCpu ? cpuTemperature : isDisk ? diskTemperature : null;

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

              {(isCpu || isDisk) && (
                <div
                  className={`system-card-temperature ${temperature !== null ? "is-available" : "is-unavailable"}`}
                  aria-label={
                    isCpu ? "Температура процессора" : "Температура диска"
                  }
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
          CPU, оперативная память, накопители и сеть
          передаются через C++ DLL и Rust Core.
          Показатели обновляются автоматически.
          Доступность GPU и температур зависит от
          подключённых источников данных.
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
          <p className="monitoring-error">{metricsError}</p>
        )}

        <div className="placeholder-footnote">
          <Terminal size={16} />
          ЛОКАЛЬНАЯ ОБРАБОТКА · C++ / RUST
        </div>
      </div>
    </>
  );
}
