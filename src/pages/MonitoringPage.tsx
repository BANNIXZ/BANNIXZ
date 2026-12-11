import { Fragment, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, Thermometer } from "lucide-react";
import { systemCards } from "../config/modules";
import type { SystemMetrics } from "../hooks/useSystemMetrics";
import type { PerformanceMode } from "../App";
import type { MotionStyle } from "../hooks/useAppearance";
import { HardwareDetails } from "../components/HardwareDetails";

type Props = {
  metrics: SystemMetrics | null;
  metricsError: string | null;
  performanceMode: PerformanceMode;
  motionStyle: MotionStyle;
};

function formatGB(bytes: number) {
  return (bytes / 1024 ** 3).toFixed(2);
}

function formatMBps(bytes: number) {
  return (bytes / 1024 ** 2).toFixed(2);
}

const monitoringCardOrder: Record<string, number> = {
  CPU: 0,
  GPU: 1,
  RAM: 2,
  BOARD: 3,
  DISK: 4,
  NET: 5,
};

const orderedSystemCards = [...systemCards].sort(
  (left, right) =>
    (monitoringCardOrder[left.short] ?? 99) - (monitoringCardOrder[right.short] ?? 99)
);

export function MonitoringPage({
  metrics,
  metricsError,
  performanceMode,
  motionStyle,
}: Props) {
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [closingCard, setClosingCard] = useState<string | null>(null);

  const toggleCard = (short: string) => {
    if (expandedCard === short) {
      setExpandedCard(null);
      setClosingCard(short);
      return;
    }

    setExpandedCard(short);
    setClosingCard(null);
  };

  const expandDuration =
    performanceMode === "low" || motionStyle === "reduced"
      ? 0
      : motionStyle === "precise"
        ? 0.16
        : performanceMode === "balanced"
          ? 0.20
          : performanceMode === "ultra"
            ? 0.30
            : 0.26;
  const expandEase = [0.22, 1, 0.36, 1] as const;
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

  const gpuTemperature =
    metrics &&
    metrics.gpu_temperature_valid &&
    metrics.gpu_temperature_celsius !== null &&
    Number.isFinite(metrics.gpu_temperature_celsius)
      ? metrics.gpu_temperature_celsius
      : null;

  const detailsCardShort = expandedCard ?? closingCard;
  const detailsCard = systemCards.find((card) => card.short === detailsCardShort);
  const detailsVisible = expandedCard !== null;

  return (
    <section className="monitoring-page" aria-label="Системный мониторинг">
      <div className="section-heading">
        <div>
          <span className="section-kicker">СИСТЕМНЫЙ МОНИТОРИНГ</span>
          <h3>Показатели оборудования</h3>
        </div>
      </div>

      <div className="system-grid">
        {orderedSystemCards.map((card, cardIndex) => {
          const Icon = card.icon;
          const isCpu = card.short === "CPU";
          const isBoard = card.short === "BOARD";
          const isRam = card.short === "RAM";
          const isDisk = card.short === "DISK";
          const isGpu = card.short === "GPU";
          const isNetwork = card.short === "NET";

          let value = "—";
          let valueUnit = card.short;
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
            valueUnit = maximumTemperature === null ? "ДАТЧИКОВ" : "°C";
            detail = `${temperatures.length} температур · ${fans.length} вентиляторов · ${voltages.length} напряжений`;
            status = sensorsCount > 0 ? "АКТИВЕН" : "НЕТ ДАННЫХ";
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
              `Чт ${read} / Зап ${write} МБ/с`;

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

            status = "АКТИВЕН";
          } else if (isGpu && metrics?.gpu_valid) {
            detail = metrics.gpu_name || "Видеокарта обнаружена";
            status = "ОБНАРУЖЕН";
          } else if (isGpu && metrics) {
            status = "НЕДОСТУПЕН";
            detail = "Видеокарта или системные счётчики не обнаружены";
          }

          if (isNetwork && networkSpeedAvailable) {
            value =
              `${formatMBps(metrics!.network_download_bytes_per_sec!)} МБ/с`;
            detail =
              `↓ ${formatMBps(metrics!.network_download_bytes_per_sec!)} МБ/с · ` +
              `↑ ${formatMBps(metrics!.network_upload_bytes_per_sec!)} МБ/с`;
            detail +=
              ` · Получено ${formatGB(metrics!.network_received_total_bytes)} / ` +
              `Отправлено ${formatGB(metrics!.network_sent_total_bytes)} ГБ`;
            status = "АКТИВЕН";
          } else if (isNetwork && networkAvailable) {
            detail = "Подключение обнаружено · ожидание замера скорости";
            status = "СБОР ДАННЫХ";
          } else if (isNetwork && metrics) {
            status = "НЕТ СОЕДИНЕНИЯ";
            detail = "Активный физический сетевой адаптер не обнаружен";
          }

          const temperature = isCpu
            ? cpuTemperature
            : isDisk
              ? diskTemperature
              : isGpu
                ? gpuTemperature
                : null;
          const isCardExpanded = expandedCard === card.short;

          return (
            <Fragment key={card.short}>
              {cardIndex === 3 && (
                <div className="monitoring-card-divider" aria-hidden="true">
                  <span>ДОПОЛНИТЕЛЬНЫЕ КОМПОНЕНТЫ</span>
                  <i />
                  <small>SECONDARY SYSTEMS</small>
                </div>
              )}
              <div
              className={`system-card ${isCardExpanded ? "is-expanded" : ""} ${cardIndex < 3 ? "is-primary" : "is-secondary"}`}
              role="button"
              tabIndex={0}
              aria-expanded={isCardExpanded}
              aria-controls={`sensor-details-${card.short.toLowerCase()}`}
              onClick={() => toggleCard(card.short)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggleCard(card.short);
                }
              }} key={card.short}>
              <div className="system-card-top">
                <div className="system-icon">
                  <Icon size={20} />
                </div>
                <div className="system-card-controls">
                  <span className="sensor-pending">{status}</span>
                  <span className="system-card-expand" aria-hidden="true"><ChevronDown size={16} /></span>
                </div>
              </div>

              <div className="system-card-name">{card.name}</div>

              <div className="system-card-value">
                {value} <small>{valueUnit}</small>
              </div>

              <div className="system-card-bottom">
                <span className="pending-dot" />
                <span title={detail}>{detail}</span>
              </div>

              {(isCpu || isDisk || isGpu) && (
                <div
                  className={`system-card-temperature ${temperature !== null ? "is-available" : "is-unavailable"}`}
                  aria-label={
                    isCpu
                      ? "Температура процессора"
                      : isDisk
                        ? "Температура диска"
                        : "Температура видеокарты"
                  }
                >
                  <Thermometer size={14} />
                  <span>
                    {isCpu
                      ? "Температура процессора"
                      : isDisk
                          ? "Температура диска"
                          : "Температура видеокарты"}
                  </span>
                  <strong>
                    {temperature !== null
                      ? `${temperature.toFixed(0)}°C`
                      : "НЕТ ДАННЫХ"}
                  </strong>
                </div>
              )}


              </div>
            </Fragment>
          );
        })}
      </div>


      {detailsCard && (
        <motion.section
          key={detailsCard.short}
          id={`sensor-details-${detailsCard.short.toLowerCase()}`}
          className="monitoring-details-panel"
          initial={false}
          animate={{
            height: detailsVisible ? "auto" : 0,
            opacity: detailsVisible ? 1 : 0,
            marginTop: detailsVisible ? 16 : 0,
          }}
          transition={{
            height: { duration: expandDuration, ease: expandEase },
            opacity: { duration: expandDuration ? Math.min(expandDuration, 0.17) : 0, ease: "easeOut" },
            marginTop: { duration: expandDuration, ease: expandEase },
          }}
          style={{
            display: "block",
            width: "100%",
            minWidth: 0,
            maxWidth: "100%",
            overflow: "hidden",
            pointerEvents: detailsVisible ? "auto" : "none",
          }}
          aria-hidden={!detailsVisible}
          onAnimationComplete={() => {
            if (!detailsVisible) {
              setClosingCard((current) => current === detailsCard.short ? null : current);
            }
          }}
        >
          <div className="monitoring-details-panel-inner">
            <div className="monitoring-details-panel-heading">
              <div>
                <span>ПОДРОБНОСТИ ДАТЧИКОВ</span>
                <strong>{detailsCard.name}</strong>
              </div>
              <button
                type="button"
                onClick={() => toggleCard(detailsCard.short)}
                aria-label="Свернуть подробности датчика"
              >
                <ChevronDown size={15} />
                Свернуть
              </button>
            </div>
            <HardwareDetails
              kind={detailsCard.short as "CPU" | "RAM" | "GPU" | "DISK" | "NET" | "BOARD"}
              metrics={metrics}
            />
          </div>
        </motion.section>
      )}

      <div className={`monitoring-status ${metricsError ? "is-error" : ""}`}>
        <span className="monitoring-status-dot" />
        {metricsError
          ? `Ошибка получения данных: ${metricsError}`
          : metrics
            ? "Показатели обновляются автоматически."
            : "Ожидание данных мониторинга."}
      </div>
    </section>
  );
}
