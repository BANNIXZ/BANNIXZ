import { useMemo, useState } from "react";
import {
  Activity, Cpu, Database, Fan, HardDrive, MemoryStick,
  Monitor, Network, Server, Thermometer, Zap,
} from "lucide-react";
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

type Key = "CPU" | "GPU" | "RAM" | "BOARD" | "DISK" | "NET";
const toGB = (bytes: number) => (bytes / 1024 ** 3).toFixed(2);
const toMB = (bytes: number | null) => bytes == null ? "—" : (bytes / 1024 ** 2).toFixed(2);

const icons = {
  CPU: Cpu, GPU: Monitor, RAM: MemoryStick, BOARD: Server, DISK: HardDrive, NET: Network,
};

export function MonitoringPage({ metrics, metricsError }: Props) {
  const [selected, setSelected] = useState<Key>("CPU");

  const cpuTemp = metrics?.cpu_temperature_valid && metrics.cpu_temperature_celsius != null
    ? metrics.cpu_temperature_celsius : null;
  const gpuTemp = metrics?.gpu_temperature_valid && metrics.gpu_temperature_celsius != null
    ? metrics.gpu_temperature_celsius : null;
  const diskTemp = metrics?.disk_temperature_valid && metrics.disk_temperature_celsius != null
    ? metrics.disk_temperature_celsius : null;

  const values = useMemo(() => {
    const rows: Record<Key, { value: string; unit: string; description: string; status: string; progress: number | null; temperature?: number | null }> = {
      CPU: {
        value: metrics?.cpu_usage_percent == null ? "—" : metrics.cpu_usage_percent.toFixed(1),
        unit: "%",
        description: "Загрузка процессора",
        status: metrics?.cpu_usage_percent == null ? "ОЖИДАНИЕ" : "АКТИВЕН",
        progress: metrics?.cpu_usage_percent ?? null,
        temperature: cpuTemp,
      },
      GPU: {
        value: metrics?.gpu_usage_valid && metrics.gpu_usage_percent != null ? metrics.gpu_usage_percent.toFixed(1) : "—",
        unit: "%",
        description: metrics?.gpu_name || "Видеокарта не определена",
        status: metrics?.gpu_valid ? "ОБНАРУЖЕНА" : "НЕТ ДАННЫХ",
        progress: metrics?.gpu_usage_valid ? metrics.gpu_usage_percent : null,
        temperature: gpuTemp,
      },
      RAM: {
        value: metrics?.ram_usage_percent == null ? "—" : metrics.ram_usage_percent.toFixed(1),
        unit: "%",
        description: metrics && metrics.ram_total_bytes > 0 ? `${toGB(metrics.ram_used_bytes)} из ${toGB(metrics.ram_total_bytes)} ГБ` : "Данные памяти недоступны",
        status: metrics?.ram_usage_percent == null ? "НЕТ ДАННЫХ" : "АКТИВНА",
        progress: metrics?.ram_usage_percent ?? null,
      },
      BOARD: {
        value: metrics ? String(metrics.motherboard_temperatures_celsius.length + metrics.motherboard_fan_speeds_rpm.length + metrics.motherboard_voltages_v.length) : "—",
        unit: "ДАТЧ.",
        description: "Температуры, вентиляторы и напряжения",
        status: metrics && (metrics.motherboard_temperatures_celsius.length + metrics.motherboard_fan_speeds_rpm.length + metrics.motherboard_voltages_v.length) > 0 ? "АКТИВНА" : "НЕТ ДАННЫХ",
        progress: null,
      },
      DISK: {
        value: metrics?.disk_valid && metrics.disk_usage_percent != null ? metrics.disk_usage_percent.toFixed(1) : "—",
        unit: metrics?.disk_valid ? "%" : "",
        description: metrics?.disk_valid ? `Свободно ${toGB(metrics.disk_free_bytes)} ГБ · чтение ${toMB(metrics.disk_read_bytes_per_sec)} МБ/с` : "Системный том недоступен",
        status: metrics?.disk_valid ? "АКТИВЕН" : "НЕТ ДАННЫХ",
        progress: metrics?.disk_valid ? metrics.disk_usage_percent : null,
        temperature: diskTemp,
      },
      NET: {
        value: metrics?.network_speed_valid && metrics.network_download_bytes_per_sec != null ? toMB(metrics.network_download_bytes_per_sec) : "—",
        unit: "МБ/с",
        description: metrics?.network_adapter_name || "Сетевой адаптер не определён",
        status: metrics?.network_valid ? "ПОДКЛЮЧЕНА" : "НЕТ ДАННЫХ",
        progress: null,
      },
    };
    return rows;
  }, [metrics, cpuTemp, gpuTemp, diskTemp]);

  const selectedCard = systemCards.find((card) => card.short === selected);
  const selectedIcon = icons[selected];
  const selectedValue = values[selected];
  const progress = selectedValue.progress == null ? null : Math.max(0, Math.min(100, selectedValue.progress));

  return (
    <div className="v3-monitoring">
      <section className="v3-monitor-overview">
        <div>
          <span className="v3-section-overline">HARDWARE TELEMETRY / LIVE</span>
          <h2>Контроль оборудования</h2>
          <p>Выбери компонент, чтобы открыть его датчики и расширенные показатели.</p>
        </div>
        <div className="v3-monitor-cycle"><span className="v3-pulse" /><div><strong>АВТООБНОВЛЕНИЕ</strong><small>ИНТЕРВАЛ ЗАДАН В НАСТРОЙКАХ</small></div></div>
      </section>

      <div className="v3-monitor-primary-grid">
        {(["CPU", "GPU", "RAM"] as Key[]).map((key) => {
          const Icon = icons[key];
          const item = values[key];
          const active = selected === key;
          const amount = item.progress == null ? null : Math.max(0, Math.min(100, item.progress));
          return (
            <button type="button" key={key} className={`v3-hardware-card is-primary ${active ? "is-selected" : ""}`} onClick={() => setSelected(key)} aria-pressed={active}>
              <span className="v3-hardware-card-top"><span className="v3-hardware-icon"><Icon size={19} /></span><span className={`v3-state-pill ${item.progress == null ? "is-muted" : "is-ok"}`}><i />{item.status}</span></span>
              <span className="v3-hardware-name">{key === "CPU" ? "Процессор" : key === "GPU" ? "Видеокарта" : "Оперативная память"}</span>
              <span className="v3-hardware-main-value">{item.value}<small>{item.unit}</small></span>
              <span className="v3-hardware-description">{item.description}</span>
              <span className="v3-hardware-meter"><i style={{ width: amount == null ? "0%" : `${amount}%` }} /></span>
              {item.temperature !== undefined && <span className="v3-hardware-temperature"><Thermometer size={14} /> Температура <b>{item.temperature == null ? "НЕТ ДАННЫХ" : `${item.temperature.toFixed(0)} °C`}</b></span>}
              <span className="v3-hardware-open">{active ? "ВЫБРАНО" : "ОТКРЫТЬ ДЕТАЛИ"} <span>↗</span></span>
            </button>
          );
        })}
      </div>

      <section className="v3-subsystems-section">
        <div className="v3-subsystems-heading"><div><span className="v3-section-overline">SYSTEM COMPONENTS</span><h3>Остальные компоненты</h3></div><span>03 МОДУЛЯ</span></div>
        <div className="v3-subsystem-list">
          {(["BOARD", "DISK", "NET"] as Key[]).map((key) => {
            const Icon = icons[key];
            const item = values[key];
            return (
              <button type="button" key={key} className={`v3-subsystem-row ${selected === key ? "is-selected" : ""}`} onClick={() => setSelected(key)} aria-pressed={selected === key}>
                <span className="v3-subsystem-icon"><Icon size={18} /></span>
                <span className="v3-subsystem-copy"><strong>{key === "BOARD" ? "Материнская плата" : key === "DISK" ? "Накопители" : "Сетевой адаптер"}</strong><small>{item.description}</small></span>
                <span className={`v3-subsystem-reading ${item.progress == null ? "is-empty" : ""}`}>{item.value} <small>{item.unit}</small></span>
                <span className={`v3-state-pill ${item.progress == null ? "is-muted" : "is-ok"}`}><i />{item.status}</span>
                <span className="v3-subsystem-chevron">›</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="v3-sensor-workbench">
        <div className="v3-sensor-workbench-header">
          <div className="v3-sensor-title-wrap">
            <span className="v3-sensor-selected-icon"><selectedIcon size={19} /></span>
            <div><span className="v3-section-overline">COMPONENT INSPECTOR</span><h3>{selectedCard?.name || selected}</h3></div>
          </div>
          <div className="v3-sensor-selected-state"><span className="v3-pulse" /> {selectedValue.status}</div>
        </div>
        <div className="v3-sensor-summary">
          <div><span>ОСНОВНОЙ ПОКАЗАТЕЛЬ</span><strong>{selectedValue.value}<small>{selectedValue.unit}</small></strong><em>{selectedValue.description}</em></div>
          {selectedValue.temperature !== undefined && <div><span>ТЕМПЕРАТУРА</span><strong>{selectedValue.temperature == null ? "—" : selectedValue.temperature.toFixed(1)}<small>°C</small></strong><em>Только при наличии датчика</em></div>}
          {selected === "NET" && <div><span>ПЕРЕДАЧА</span><strong>{metrics?.network_speed_valid ? `${toMB(metrics.network_upload_bytes_per_sec)}` : "—"}<small>МБ/с ↑</small></strong><em>Исходящий трафик</em></div>}
          {selected === "DISK" && <div><span>ЗАПИСЬ</span><strong>{metrics?.disk_io_valid ? toMB(metrics.disk_write_bytes_per_sec) : "—"}<small>МБ/с</small></strong><em>Скорость записи</em></div>}
        </div>
        <div className="v3-sensor-detail-heading"><div><strong>Датчики и подробные данные</strong><small>Доступные значения, полученные от системных модулей</small></div><span>RAW TELEMETRY</span></div>
        <HardwareDetails kind={selected} metrics={metrics} />
      </section>

      <div className={`v3-monitor-status ${metricsError ? "has-error" : ""}`}><i />{metricsError ? `Ошибка получения метрик: ${metricsError}` : metrics ? "Показатели поступают из локального системного ядра XEON HUB." : "Ожидание первого пакета телеметрии."}</div>
    </div>
  );
}
