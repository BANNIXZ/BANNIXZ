import { useMemo, useState } from "react";
import {
  Activity, Cpu, HardDrive, MemoryStick, Monitor, Network, Server, Thermometer,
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
const toMB = (bytes: number | null | undefined) => bytes == null ? "—" : (bytes / 1024 ** 2).toFixed(2);
const icons = { CPU: Cpu, GPU: Monitor, RAM: MemoryStick, BOARD: Server, DISK: HardDrive, NET: Network };

type ComponentValue = {
  value: string;
  unit: string;
  description: string;
  status: string;
  progress: number | null;
  temperature?: number | null;
};

export function MonitoringPage({ metrics, metricsError }: Props) {
  const [selected, setSelected] = useState<Key>("CPU");
  const values = useMemo(() => {
    const boardCount = metrics
      ? metrics.motherboard_temperatures_celsius.length + metrics.motherboard_fan_speeds_rpm.length + metrics.motherboard_voltages_v.length
      : 0;
    const rows: Record<Key, ComponentValue> = {
      CPU: {
        value: metrics?.cpu_usage_percent == null ? "—" : metrics.cpu_usage_percent.toFixed(1),
        unit: "%",
        description: "Текущая загрузка процессора",
        status: metrics?.cpu_usage_percent == null ? "ОЖИДАНИЕ" : "АКТИВЕН",
        progress: metrics?.cpu_usage_percent ?? null,
        temperature: metrics?.cpu_temperature_valid ? metrics.cpu_temperature_celsius : null,
      },
      GPU: {
        value: metrics?.gpu_usage_valid && metrics.gpu_usage_percent != null ? metrics.gpu_usage_percent.toFixed(1) : "—",
        unit: "%",
        description: metrics?.gpu_name || "Видеокарта не определена",
        status: metrics?.gpu_valid ? "ОБНАРУЖЕНА" : "НЕТ ДАННЫХ",
        progress: metrics?.gpu_usage_valid ? metrics.gpu_usage_percent : null,
        temperature: metrics?.gpu_temperature_valid ? metrics.gpu_temperature_celsius : null,
      },
      RAM: {
        value: metrics?.ram_usage_percent == null ? "—" : metrics.ram_usage_percent.toFixed(1),
        unit: "%",
        description: metrics && metrics.ram_total_bytes > 0
          ? `${toGB(metrics.ram_used_bytes)} из ${toGB(metrics.ram_total_bytes)} ГБ занято`
          : "Данные памяти недоступны",
        status: metrics?.ram_usage_percent == null ? "НЕТ ДАННЫХ" : "АКТИВНА",
        progress: metrics?.ram_usage_percent ?? null,
      },
      BOARD: {
        value: String(boardCount),
        unit: "ДАТЧ.",
        description: "Температуры, обороты вентиляторов и напряжения",
        status: boardCount > 0 ? "АКТИВНА" : "НЕТ ДАННЫХ",
        progress: null,
      },
      DISK: {
        value: metrics?.disk_valid && metrics.disk_usage_percent != null ? metrics.disk_usage_percent.toFixed(1) : "—",
        unit: metrics?.disk_valid ? "%" : "",
        description: metrics?.disk_valid ? `Свободно ${toGB(metrics.disk_free_bytes)} ГБ` : "Системный том недоступен",
        status: metrics?.disk_valid ? "АКТИВЕН" : "НЕТ ДАННЫХ",
        progress: metrics?.disk_valid ? metrics.disk_usage_percent : null,
        temperature: metrics?.disk_temperature_valid ? metrics.disk_temperature_celsius : null,
      },
      NET: {
        value: metrics?.network_speed_valid ? toMB(metrics.network_download_bytes_per_sec) : "—",
        unit: "МБ/с",
        description: metrics?.network_adapter_name || "Сетевой адаптер не определён",
        status: metrics?.network_valid ? "ПОДКЛЮЧЕНА" : "НЕТ ДАННЫХ",
        progress: null,
      },
    };
    return rows;
  }, [metrics]);

  const selectedCard = systemCards.find((card) => card.short === selected);
  const SelectedIcon = icons[selected];
  const selectedValue = values[selected];
  const onlineCount = Object.values(values).filter((value) => value.status !== "НЕТ ДАННЫХ" && value.status !== "ОЖИДАНИЕ").length;

  return (
    <div className="nebula-monitoring">
      <section className="nebula-monitor-overview">
        <div><span className="nebula-overline">HARDWARE TELEMETRY / LIVE</span><h2>Оборудование и датчики</h2><p>Выбери компонент для просмотра подробных характеристик и показаний системных сенсоров.</p></div>
        <div className="nebula-live-badge"><i /><span><strong>АВТООБНОВЛЕНИЕ</strong><small>ПРОФИЛЬ В НАСТРОЙКАХ</small></span></div>
      </section>

      <section className="nebula-monitor-card-grid">
        {(["CPU", "GPU", "RAM", "BOARD", "DISK", "NET"] as Key[]).map((key) => {
          const Icon = icons[key];
          const item = values[key];
          const active = selected === key;
          const amount = item.progress == null ? 0 : Math.max(0, Math.min(100, item.progress));
          const label = key === "CPU" ? "Процессор" : key === "GPU" ? "Видеокарта" : key === "RAM" ? "Оперативная память" : key === "BOARD" ? "Материнская плата" : key === "DISK" ? "Накопители" : "Сеть";
          return (
            <button type="button" className={`nebula-component-card ${active ? "is-selected" : ""}`} key={key} onClick={() => setSelected(key)} aria-pressed={active}>
              <span className="nebula-component-top"><span className="nebula-component-icon"><Icon size={18} /></span><span className={`nebula-component-status ${item.progress == null && key !== "BOARD" ? "is-muted" : "is-ready"}`}><i />{item.status}</span></span>
              <span className="nebula-component-title">{label}</span>
              <span className="nebula-component-value">{item.value}<small>{item.unit}</small></span>
              <span className="nebula-component-description">{item.description}</span>
              <span className="nebula-component-progress"><i style={{ width: `${amount}%` }} /></span>
              {item.temperature !== undefined && <span className="nebula-component-temp"><Thermometer size={13} /> Температура <b>{item.temperature == null ? "—" : `${item.temperature.toFixed(0)} °C`}</b></span>}
              <span className="nebula-component-link">{active ? "ВЫБРАНО" : "ОТКРЫТЬ ДЕТАЛИ"} <span>↗</span></span>
            </button>
          );
        })}
      </section>

      <section className="nebula-glass-card nebula-inspector">
        <div className="nebula-inspector-heading">
          <div className="nebula-inspector-title"><span className="nebula-inspector-icon"><SelectedIcon size={19} /></span><div><span className="nebula-overline">COMPONENT INSPECTOR</span><h3>{selectedCard?.name || selected}</h3></div></div>
          <div className="nebula-inspector-state"><i />{selectedValue.status}</div>
        </div>

        <div className="nebula-inspector-stats">
          <div><span>ОСНОВНОЙ ПОКАЗАТЕЛЬ</span><strong>{selectedValue.value}<small>{selectedValue.unit}</small></strong><em>{selectedValue.description}</em></div>
          {selectedValue.temperature !== undefined && <div><span>ТЕМПЕРАТУРА</span><strong>{selectedValue.temperature == null ? "—" : selectedValue.temperature.toFixed(1)}<small>°C</small></strong><em>Только при наличии аппаратного датчика</em></div>}
          {selected === "GPU" && <div><span>ВИДЕОПАМЯТЬ</span><strong>{metrics?.gpu_memory_valid ? toGB(metrics.gpu_dedicated_memory_used_bytes) : "—"}<small>ГБ</small></strong><em>{metrics?.gpu_memory_valid ? `Из ${toGB(metrics.gpu_dedicated_memory_total_bytes)} ГБ` : "Счётчик недоступен"}</em></div>}
          {selected === "NET" && <div><span>ОТПРАВКА</span><strong>{metrics?.network_speed_valid ? toMB(metrics.network_upload_bytes_per_sec) : "—"}<small>МБ/с</small></strong><em>Исходящий трафик</em></div>}
          {selected === "DISK" && <div><span>ЗАПИСЬ</span><strong>{metrics?.disk_io_valid ? toMB(metrics.disk_write_bytes_per_sec) : "—"}<small>МБ/с</small></strong><em>Скорость записи на накопитель</em></div>}
        </div>

        <div className="nebula-sensor-heading"><div><strong>Датчики и подробные данные</strong><small>Фактические значения от локальных системных модулей</small></div><span>LIVE SENSOR DATA</span></div>
        <HardwareDetails kind={selected} metrics={metrics} />
      </section>

      <div className={`nebula-monitor-footer ${metricsError ? "has-error" : ""}`}><i />{metricsError ? `Ошибка получения метрик: ${metricsError}` : metrics ? `Активные модули: ${onlineCount} из 6 · данные обновляются по выбранному профилю.` : "Ожидание первого пакета телеметрии."}</div>
    </div>
  );
}
