import type { SystemMetrics, SensorReading } from "../hooks/useSystemMetrics";

type Props = {
  kind: "CPU" | "RAM" | "GPU" | "DISK" | "NET";
  metrics: SystemMetrics | null;
};

function formatGB(bytes: number) {
  return `${(bytes / 1024 ** 3).toFixed(2)} ГБ`;
}

function formatMBps(bytesPerSecond: number) {
  return `${(bytesPerSecond / 1024 ** 2).toFixed(2)} МБ/с`;
}

function SensorGroup({
  title,
  readings,
  unit,
  digits = 1,
  divisor = 1,
}: {
  title: string;
  readings: SensorReading[];
  unit: string;
  digits?: number;
  divisor?: number;
}) {
  if (readings.length === 0) return null;

  return (
    <div className="hardware-sensor-group">
      <strong>{title}</strong>
      <div className="hardware-sensor-list">
        {readings.map((sensor, index) => (
          <div className="hardware-sensor-row" key={`${sensor.name}-${index}`}>
            <span>{sensor.name}</span>
            <b>{(sensor.value / divisor).toFixed(digits)} {unit}</b>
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
        <SensorGroup title="Частоты ядер" readings={metrics.cpu_core_frequencies_mhz} unit="МГц" digits={0} />
        <SensorGroup title="Загрузка потоков" readings={metrics.cpu_thread_loads_percent} unit="%" />
        <SensorGroup title="Напряжения ядер процессора" readings={metrics.cpu_voltages_v} unit="В" digits={3} />
        <SensorGroup title="Потребляемая мощность CPU" readings={metrics.cpu_power_w} unit="Вт" digits={2} />
        <SensorGroup title="Температуры материнской платы" readings={metrics.motherboard_temperatures_celsius} unit="°C" />
        <SensorGroup title="Скорость вентиляторов" readings={metrics.motherboard_fan_speeds_rpm} unit="об/мин" digits={0} />
        <SensorGroup title="Напряжения материнской платы" readings={metrics.motherboard_voltages_v} unit="В" digits={3} />
        {metrics.cpu_core_temperatures_celsius.length === 0 &&
          metrics.cpu_core_frequencies_mhz.length === 0 &&
          metrics.cpu_power_w.length === 0 &&
          metrics.motherboard_temperatures_celsius.length === 0 &&
          metrics.motherboard_fan_speeds_rpm.length === 0 && (
            <div className="hardware-details-empty">Дополнительные датчики процессора и платы не обнаружены.</div>
          )}
      </div>
    );
  }

  if (kind === "RAM") {
    const used = metrics.ram_used_bytes;
    const total = metrics.ram_total_bytes;
    const available = Math.max(0, total - used);
    const modulesDetected = metrics.memory_module_capacities_bytes.length > 0;
    const temperaturesDetected = metrics.memory_temperatures_celsius.length > 0;

    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">ОПЕРАТИВНАЯ ПАМЯТЬ</strong>
        <div className="hardware-sensor-row"><span>Используется</span><b>{formatGB(used)}</b></div>
        <div className="hardware-sensor-row"><span>Всего доступно системе</span><b>{formatGB(total)}</b></div>
        <div className="hardware-sensor-row"><span>Свободно</span><b>{formatGB(available)}</b></div>
        <div className="hardware-sensor-row"><span>Загрузка памяти</span><b>{metrics.ram_usage_percent == null ? "—" : `${metrics.ram_usage_percent.toFixed(1)} %`}</b></div>
        <SensorGroup
          title="Объём обнаруженных модулей"
          readings={metrics.memory_module_capacities_bytes}
          unit="ГБ"
          digits={2}
          divisor={1024 ** 3}
        />
        <SensorGroup title="Температуры модулей ОЗУ" readings={metrics.memory_temperatures_celsius} unit="°C" />
        <SensorGroup title="Тайминги памяти (SPD)" readings={metrics.memory_timings_ns} unit="нс" digits={2} />
        <div className="hardware-details-empty">
          {temperaturesDetected
            ? "Температурные датчики модулей RAM обнаружены."
            : modulesDetected
              ? "Планки RAM обнаружены, но их температурные датчики отсутствуют или недоступны через SMBus."
              : "Модули не обнаружены через SPD/SMBus. Это не мешает Windows показывать общий объём и загрузку RAM."}
        </div>
      </div>
    );
  }

  if (kind === "GPU") {
    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">ВИДЕОКАРТА</strong>
        <div className="hardware-sensor-row"><span>Модель</span><b>{metrics.gpu_name || "Не обнаружена"}</b></div>
        <div className="hardware-sensor-row"><span>Загрузка видеокарты</span><b>{metrics.gpu_usage_percent == null ? "—" : `${metrics.gpu_usage_percent.toFixed(1)} %`}</b></div>
        <div className="hardware-sensor-row"><span>Температура</span><b>{metrics.gpu_temperature_celsius == null ? "—" : `${metrics.gpu_temperature_celsius.toFixed(0)} °C`}</b></div>
        <div className="hardware-sensor-row">
          <span>Выделенная видеопамять (VRAM)</span>
          <b>{metrics.gpu_dedicated_memory_total_bytes > 0
            ? `${formatGB(metrics.gpu_dedicated_memory_used_bytes)} / ${formatGB(metrics.gpu_dedicated_memory_total_bytes)}`
            : "—"}</b>
        </div>
        <div className="hardware-sensor-row">
          <span>Загрузка VRAM</span>
          <b>{metrics.gpu_dedicated_memory_usage_percent == null ? "—" : `${metrics.gpu_dedicated_memory_usage_percent.toFixed(1)} %`}</b>
        </div>
        <div className="hardware-sensor-row">
          <span>Общая память видеокарты</span>
          <b>{metrics.gpu_shared_memory_used_bytes > 0 ? formatGB(metrics.gpu_shared_memory_used_bytes) : "—"}</b>
        </div>
      </div>
    );
  }

  if (kind === "DISK") {
    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">НАКОПИТЕЛИ И SMART</strong>
        <SensorGroup title="Температуры накопителей" readings={metrics.drive_temperatures_celsius} unit="°C" />
        <SensorGroup title="Состояние и остаточный ресурс" readings={metrics.drive_health} unit="%" digits={0} />
        <SensorGroup title="Время работы накопителей" readings={metrics.drive_power_on_hours} unit="ч" digits={0} />
        <div className="hardware-sensor-row"><span>Скорость чтения</span><b>{metrics.disk_read_bytes_per_sec == null ? "—" : formatMBps(metrics.disk_read_bytes_per_sec)}</b></div>
        <div className="hardware-sensor-row"><span>Скорость записи</span><b>{metrics.disk_write_bytes_per_sec == null ? "—" : formatMBps(metrics.disk_write_bytes_per_sec)}</b></div>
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
      <div className="hardware-sensor-row"><span>Адаптер</span><b>{metrics.network_adapter_name || "Не обнаружен"}</b></div>
      <div className="hardware-sensor-row"><span>Приём</span><b>{metrics.network_download_bytes_per_sec == null ? "—" : formatMBps(metrics.network_download_bytes_per_sec)}</b></div>
      <div className="hardware-sensor-row"><span>Передача</span><b>{metrics.network_upload_bytes_per_sec == null ? "—" : formatMBps(metrics.network_upload_bytes_per_sec)}</b></div>
      <div className="hardware-sensor-row"><span>Получено за время работы</span><b>{formatGB(metrics.network_received_total_bytes)}</b></div>
      <div className="hardware-sensor-row"><span>Отправлено за время работы</span><b>{formatGB(metrics.network_sent_total_bytes)}</b></div>
    </div>
  );
}
