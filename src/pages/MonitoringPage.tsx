import { useEffect, useMemo, useState } from "react";
import {
  Cpu,
  HardDrive,
  MemoryStick,
  Monitor,
  Network,
  Server,
  Thermometer,
} from "lucide-react";
import { systemCards } from "../config/modules";
import type { MonitoringSectionKey } from "../config/navigation";
import type { SystemMetrics } from "../hooks/useSystemMetrics";
import { useSmoothNumber } from "../hooks/useSmoothNumber";
import type { PerformanceMode } from "../App";
import type { MotionStyle } from "../hooks/useAppearance";
import { HardwareDetails } from "../components/HardwareDetails";

type Props = {
  metrics: SystemMetrics | null;
  metricsError: string | null;
  performanceMode: PerformanceMode;
  motionStyle: MotionStyle;
  initialSection?: MonitoringSectionKey;
};

type Key = MonitoringSectionKey;

const toGB = (bytes: number) => (bytes / 1024 ** 3).toFixed(2);
const toMB = (bytes: number | null | undefined) =>
  bytes == null ? "—" : (bytes / 1024 ** 2).toFixed(2);

const icons = {
  CPU: Cpu,
  GPU: Monitor,
  RAM: MemoryStick,
  BOARD: Server,
  DISK: HardDrive,
  NET: Network,
};

type ComponentValue = {
  value: string;
  unit: string;
  description: string;
  status: string;
  available: boolean;
  progress: number | null;
  temperature?: number | null;
};

export function MonitoringPage({
  metrics,
  metricsError,
  performanceMode,
  motionStyle,
  initialSection = "CPU",
}: Props) {
  const [selected, setSelected] = useState<Key>(initialSection);

  useEffect(() => {
    setSelected(initialSection);
  }, [initialSection]);

  const disableSmooth =
    performanceMode === "low" || motionStyle === "reduced";

  const smoothCpu = useSmoothNumber(metrics?.cpu_usage_percent ?? null, {
    performanceMode,
    disabled: disableSmooth,
  });
  const smoothCpuTemp = useSmoothNumber(
    metrics?.cpu_temperature_valid ? metrics.cpu_temperature_celsius : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothGpu = useSmoothNumber(
    metrics?.gpu_usage_valid ? metrics.gpu_usage_percent : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothGpuTemp = useSmoothNumber(
    metrics?.gpu_temperature_valid ? metrics.gpu_temperature_celsius : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothRam = useSmoothNumber(metrics?.ram_usage_percent ?? null, {
    performanceMode,
    disabled: disableSmooth,
  });
  const smoothRamUsed = useSmoothNumber(
    metrics && metrics.ram_total_bytes > 0 ? metrics.ram_used_bytes : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothDiskPct = useSmoothNumber(
    metrics?.disk_valid ? metrics.disk_usage_percent : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothDiskTemp = useSmoothNumber(
    metrics?.disk_temperature_valid ? metrics.disk_temperature_celsius : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothDiskWrite = useSmoothNumber(
    metrics?.disk_io_valid ? metrics.disk_write_bytes_per_sec : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothNetDown = useSmoothNumber(
    metrics?.network_speed_valid ? metrics.network_download_bytes_per_sec : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothNetUp = useSmoothNumber(
    metrics?.network_speed_valid ? metrics.network_upload_bytes_per_sec : null,
    { performanceMode, disabled: disableSmooth }
  );
  const smoothVramUsed = useSmoothNumber(
    metrics?.gpu_memory_valid ? metrics.gpu_dedicated_memory_used_bytes : null,
    { performanceMode, disabled: disableSmooth }
  );

  const values = useMemo(() => {
    const boardCount = metrics
      ? metrics.motherboard_temperatures_celsius.length +
        metrics.motherboard_fan_speeds_rpm.length +
        metrics.motherboard_voltages_v.length
      : 0;

    const rows: Record<Key, ComponentValue> = {
      CPU: {
        value: smoothCpu == null ? "—" : smoothCpu.toFixed(1),
        unit: "%",
        description: "Текущая загрузка CPU",
        status: metrics?.cpu_usage_percent == null ? "Ожидание" : "Активен",
        available: metrics?.cpu_usage_percent != null,
        progress: smoothCpu,
        temperature: smoothCpuTemp,
      },
      GPU: {
        value: smoothGpu == null ? "—" : smoothGpu.toFixed(1),
        unit: "%",
        description: metrics?.gpu_name || "Видеокарта не определена",
        status: metrics?.gpu_valid ? "Активна" : "Нет данных",
        available: Boolean(metrics?.gpu_valid),
        progress: smoothGpu,
        temperature: smoothGpuTemp,
      },
      RAM: {
        value: smoothRam == null ? "—" : smoothRam.toFixed(1),
        unit: "%",
        description:
          metrics && metrics.ram_total_bytes > 0 && smoothRamUsed != null
            ? `Свободно ${toGB(Math.max(0, metrics.ram_total_bytes - smoothRamUsed))} из ${toGB(metrics.ram_total_bytes)} ГБ`
            : "Данные RAM недоступны",
        status: metrics?.ram_usage_percent == null ? "Нет данных" : "Активна",
        available: metrics?.ram_usage_percent != null,
        progress: smoothRam,
      },
      BOARD: {
        value: String(boardCount),
        unit: "датч.",
        description: "Датчики платы, кулеры, питание",
        status: boardCount > 0 ? "Активна" : "Нет данных",
        available: boardCount > 0,
        progress: null,
      },
      DISK: {
        value:
          metrics?.disk_valid && smoothDiskPct != null
            ? smoothDiskPct.toFixed(1)
            : "—",
        unit: metrics?.disk_valid ? "%" : "",
        description: metrics?.disk_valid
          ? `Свободно ${toGB(metrics.disk_free_bytes)} ГБ`
          : "Системный том недоступен",
        status: metrics?.disk_valid ? "Активен" : "Нет данных",
        available: Boolean(metrics?.disk_valid),
        progress: smoothDiskPct,
        temperature: smoothDiskTemp,
      },
      NET: {
        value: smoothNetDown != null ? toMB(smoothNetDown) : "—",
        unit: "МБ/с",
        description:
          metrics?.network_adapter_name || "Сетевой адаптер не определён",
        status: metrics?.network_valid ? "Подключена" : "Нет данных",
        available: Boolean(metrics?.network_valid),
        progress: null,
      },
    };
    return rows;
  }, [
    metrics,
    smoothCpu,
    smoothCpuTemp,
    smoothDiskPct,
    smoothDiskTemp,
    smoothGpu,
    smoothGpuTemp,
    smoothNetDown,
    smoothRam,
    smoothRamUsed,
  ]);

  const selectedCard = systemCards.find((card) => card.short === selected);
  const SelectedIcon = icons[selected];
  const selectedValue = values[selected];
  const onlineCount = Object.values(values).filter((v) => v.available).length;

  return (
    <div className="nebula-monitoring">
      <section className="nebula-monitor-overview">
        <div>
          <span className="nebula-overline">Телеметрия оборудования</span>
          <h2>Оборудование и датчики</h2>
          <p>
            Выберите компонент для просмотра подробных характеристик и
            показаний системных сенсоров.
          </p>
        </div>
        <div className="nebula-live-badge">
          <i />
          <span>
            <strong>Автообновление</strong>
            <small>Интервал задаётся в шапке и настройках</small>
          </span>
        </div>
      </section>

      <section className="nebula-monitor-card-grid">
        {(["CPU", "GPU", "RAM", "BOARD", "DISK", "NET"] as Key[]).map((key) => {
          const Icon = icons[key];
          const item = values[key];
          const active = selected === key;
          const amount =
            item.progress == null
              ? 0
              : Math.max(0, Math.min(100, item.progress));
          const label =
            key === "CPU"
              ? "CPU"
              : key === "GPU"
                ? "GPU"
                : key === "RAM"
                  ? "RAM"
                  : key === "BOARD"
                    ? "Плата"
                    : key === "DISK"
                      ? "Диски"
                      : "Сеть";

          return (
            <button
              type="button"
              className={`nebula-component-card transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 ${active ? "is-selected" : ""}`}
              key={key}
              onClick={() => setSelected(key)}
              aria-pressed={active}
            >
              <span className="nebula-component-top">
                <span className="nebula-component-icon">
                  <Icon size={18} />
                </span>
                <span
                  className={`nebula-component-status whitespace-nowrap ${item.available ? "is-ready" : "is-muted"}`}
                >
                  <i />
                  {item.status}
                </span>
              </span>
              <span className="nebula-component-title">{label}</span>
              <span className="nebula-component-value">
                {item.value}
                <small>{item.unit}</small>
              </span>
              <span className="nebula-component-description">
                {item.description}
              </span>
              <span className="nebula-component-progress">
                <i style={{ width: `${amount}%` }} />
              </span>
              {item.temperature !== undefined && (
                <span className="nebula-component-temp">
                  <Thermometer size={14} /> Температура{" "}
                  <b>
                    {item.temperature == null
                      ? "—"
                      : `${item.temperature.toFixed(0)} °C`}
                  </b>
                </span>
              )}
              <span className="nebula-component-link">
                {active ? "Выбрано" : "Открыть детали"} <span>↗</span>
              </span>
            </button>
          );
        })}
      </section>

      <section className="nebula-glass-card nebula-inspector">
        <div className="nebula-inspector-heading">
          <div className="nebula-inspector-title">
            <span className="nebula-inspector-icon">
              <SelectedIcon size={19} />
            </span>
            <div>
              <span className="nebula-overline">Инспектор компонента</span>
              <h3>{selectedCard?.name || selected}</h3>
            </div>
          </div>
          <div className="nebula-inspector-state whitespace-nowrap">
            <i />
            {selectedValue.status}
          </div>
        </div>

        <div className="nebula-inspector-stats">
          <div>
            <span>Основной показатель</span>
            <strong>
              {selectedValue.value}
              <small>{selectedValue.unit}</small>
            </strong>
            <em>{selectedValue.description}</em>
          </div>

          {selectedValue.temperature !== undefined && (
            <div>
              <span>Температура</span>
              <strong>
                {selectedValue.temperature == null
                  ? "—"
                  : selectedValue.temperature.toFixed(1)}
                <small>°C</small>
              </strong>
              <em>Только при наличии аппаратного датчика</em>
            </div>
          )}

          {selected === "GPU" && (
            <div>
              <span>VRAM</span>
              <strong>
                {smoothVramUsed != null ? toGB(smoothVramUsed) : "—"}
                <small>ГБ</small>
              </strong>
              <em>
                {metrics?.gpu_memory_valid
                  ? `Из ${toGB(metrics.gpu_dedicated_memory_total_bytes)} ГБ`
                  : "Счётчик недоступен"}
              </em>
            </div>
          )}

          {selected === "NET" && (
            <div>
              <span>Отдача</span>
              <strong>
                {smoothNetUp != null ? toMB(smoothNetUp) : "—"}
                <small>МБ/с</small>
              </strong>
              <em>Исходящий трафик</em>
            </div>
          )}

          {selected === "DISK" && (
            <div>
              <span>Запись</span>
              <strong>
                {smoothDiskWrite != null ? toMB(smoothDiskWrite) : "—"}
                <small>МБ/с</small>
              </strong>
              <em>Скорость записи на накопитель</em>
            </div>
          )}
        </div>

        <div className="nebula-sensor-heading">
          <div>
            <strong>Датчики и подробные данные</strong>
            <small>
              Фактические значения от локальных системных модулей
            </small>
          </div>
          <span>Актуальные данные</span>
        </div>

        <HardwareDetails kind={selected} metrics={metrics} />
      </section>

      <div
        className={`nebula-monitor-footer ${metricsError ? "has-error" : ""}`}
      >
        <i />
        {metricsError
          ? `Ошибка получения метрик: ${metricsError}`
          : metrics
            ? `Активные модули: ${onlineCount} из 6 · данные обновляются по выбранному профилю.`
            : "Ожидание первого пакета телеметрии."}
      </div>
    </div>
  );
}