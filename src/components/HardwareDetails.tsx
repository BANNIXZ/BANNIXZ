import type { SystemMetrics, SensorReading } from "../hooks/useSystemMetrics";

type Props = {
  kind: "CPU" | "RAM" | "GPU" | "DISK" | "NET";
  metrics: SystemMetrics | null;
};

function SensorGroup({
  title,
  readings,
  unit,
  digits = 1,
}: {
  title: string;
  readings: SensorReading[];
  unit: string;
  digits?: number;
}) {
  if (readings.length === 0) return null;

  return (
    <div className="hardware-sensor-group">
      <strong>{title}</strong>
      <div className="hardware-sensor-list">
        {readings.map((sensor, index) => (
          <div className="hardware-sensor-row" key={`${sensor.name}-${index}`}>
            <span>{sensor.name}</span>
            <b>{sensor.value.toFixed(digits)} {unit}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HardwareDetails({ kind, metrics }: Props) {
  if (!metrics) {
    return <div className="hardware-details-empty">Ожидание данных датчиков…</div>;
  }

  if (kind === "CPU") {
    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">ПРОЦЕССОР И МАТЕРИНСКАЯ ПЛАТА</strong>
        <SensorGroup title="Температуры ядер" readings={metrics.cpu_core_temperatures_celsius} unit="°C" />
        <SensorGroup title="Частоты ядер" readings={metrics.cpu_core_frequencies_mhz} unit="MHz" />
        <SensorGroup title="Загрузка потоков" readings={metrics.cpu_thread_loads_percent} unit="%" />
        <SensorGroup title="Напряжения CPU" readings={metrics.cpu_voltages_v} unit="V" digits={3} />
        <SensorGroup title="Температуры платы" readings={metrics.motherboard_temperatures_celsius} unit="°C" />
        <SensorGroup title="Вентиляторы" readings={metrics.motherboard_fan_speeds_rpm} unit="RPM" digits={0} />
        <SensorGroup title="Напряжения платы" readings={metrics.motherboard_voltages_v} unit="V" digits={3} />
        {metrics.cpu_core_temperatures_celsius.length === 0 &&
          metrics.cpu_core_frequencies_mhz.length === 0 &&
          metrics.motherboard_temperatures_celsius.length === 0 &&
          metrics.motherboard_fan_speeds_rpm.length === 0 && (
            <div className="hardware-details-empty">Дополнительные датчики CPU/платы не обнаружены.</div>
          )}
      </div>
    );
  }

  if (kind === "RAM") {
    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">ОПЕРАТИВНАЯ ПАМЯТЬ</strong>
        <div className="hardware-sensor-row">
          <span>Занято</span><b>{(metrics.ram_used_bytes / 1024 ** 3).toFixed(2)} GB</b>
        </div>
        <div className="hardware-sensor-row">
          <span>Всего</span><b>{(metrics.ram_total_bytes / 1024 ** 3).toFixed(2)} GB</b>
        </div>
        <div className="hardware-details-empty">Температурный датчик RAM контроллером не обнаружен.</div>
      </div>
    );
  }

  if (kind === "GPU") {
    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">ВИДЕОКАРТА</strong>
        <div className="hardware-sensor-row">
          <span>Модель</span><b>{metrics.gpu_name || "Не обнаружена"}</b>
        </div>
        <div className="hardware-sensor-row">
          <span>Загрузка</span><b>{metrics.gpu_usage_percent == null ? "—" : `${metrics.gpu_usage_percent.toFixed(1)} %`}</b>
        </div>
        <div className="hardware-sensor-row">
          <span>Температура</span><b>{metrics.gpu_temperature_celsius == null ? "—" : `${metrics.gpu_temperature_celsius.toFixed(0)} °C`}</b>
        </div>
        <div className="hardware-sensor-row">
          <span>VRAM</span><b>{metrics.gpu_dedicated_memory_total_bytes > 0
            ? `${(metrics.gpu_dedicated_memory_used_bytes / 1024 ** 3).toFixed(2)} / ${(metrics.gpu_dedicated_memory_total_bytes / 1024 ** 3).toFixed(2)} GB`
            : "—"}</b>
        </div>
      </div>
    );
  }

  if (kind === "DISK") {
    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">НАКОПИТЕЛИ И SMART</strong>
        <SensorGroup title="Температуры накопителей" readings={metrics.drive_temperatures_celsius} unit="°C" />
        <SensorGroup title="Ресурс и запас" readings={metrics.drive_health} unit="%" digits={0} />
        <SensorGroup title="Время работы" readings={metrics.drive_power_on_hours} unit="ч" digits={0} />
        {metrics.drive_temperatures_celsius.length === 0 &&
          metrics.drive_health.length === 0 &&
          metrics.drive_power_on_hours.length === 0 && (
            <div className="hardware-details-empty">Дополнительные данные накопителей не обнаружены.</div>
          )}
      </div>
    );
  }

  return (
    <div className="hardware-details">
      <strong className="hardware-details-heading">СЕТЕВОЙ АДАПТЕР</strong>
      <div className="hardware-sensor-row">
        <span>Адаптер</span><b>{metrics.network_adapter_name || "Не обнаружен"}</b>
      </div>
      <div className="hardware-sensor-row">
        <span>Приём</span><b>{metrics.network_download_bytes_per_sec == null
          ? "—"
          : `${(metrics.network_download_bytes_per_sec / 1024 ** 2).toFixed(2)} MB/s`}</b>
      </div>
      <div className="hardware-sensor-row">
        <span>Передача</span><b>{metrics.network_upload_bytes_per_sec == null
          ? "—"
          : `${(metrics.network_upload_bytes_per_sec / 1024 ** 2).toFixed(2)} MB/s`}</b>
      </div>
    </div>
  );
}
