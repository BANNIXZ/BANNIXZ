import type { SystemMetrics, SensorReading } from "../hooks/useSystemMetrics";

type Props = {
  kind: "CPU" | "RAM" | "GPU" | "DISK" | "NET" | "BOARD";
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

function SensorValue({ label, value, unit = "" }: { label: string; value: number | null; unit?: string }) {
  return (
    <div className="hardware-sensor-row">
      <span>{label}</span>
      <b>{value == null ? "—" : `${value.toFixed(1)} ${unit}`.trim()}</b>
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
        <strong className="hardware-details-heading">ПРОЦЕССОР</strong>
        <SensorGroup title="Температуры ядер" readings={metrics.cpu_core_temperatures_celsius} unit="°C" />
        <SensorGroup title="Частоты ядер" readings={metrics.cpu_core_frequencies_mhz} unit="МГц" digits={0} />
        <SensorGroup title="Загрузка потоков" readings={metrics.cpu_thread_loads_percent} unit="%" />
        <SensorGroup title="Напряжения ядер" readings={metrics.cpu_voltages_v} unit="В" digits={3} />
        <SensorGroup title="Потребляемая мощность" readings={metrics.cpu_power_w} unit="Вт" digits={2} />
        {metrics.cpu_core_temperatures_celsius.length === 0 &&
          metrics.cpu_core_frequencies_mhz.length === 0 &&
          metrics.cpu_power_w.length === 0 && (
            <div className="hardware-details-empty">Дополнительные датчики процессора не обнаружены.</div>
          )}
      </div>
    );
  }

  if (kind === "BOARD") {
    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">МАТЕРИНСКАЯ ПЛАТА И КОНТРОЛЛЕРЫ</strong>
        <SensorGroup title="Температуры платы и контроллеров" readings={metrics.motherboard_temperatures_celsius} unit="°C" />
        <SensorGroup title="Скорость вентиляторов" readings={metrics.motherboard_fan_speeds_rpm} unit="об/мин" digits={0} />
        <SensorGroup title="Напряжения" readings={metrics.motherboard_voltages_v} unit="В" digits={3} />
        {metrics.motherboard_temperatures_celsius.length === 0 &&
          metrics.motherboard_fan_speeds_rpm.length === 0 &&
          metrics.motherboard_voltages_v.length === 0 && (
            <div className="hardware-details-empty">Контроллер материнской платы не передал дополнительные датчики.</div>
          )}
      </div>
    );
  }

  if (kind === "RAM") {
    const used = metrics.ram_used_bytes;
    const total = metrics.ram_total_bytes;
    const available = Math.max(0, total - used);
    const modulesDetected = metrics.memory_modules.length > 0;
    const temperaturesDetected = metrics.memory_temperatures_celsius.length > 0;

    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">ОПЕРАТИВНАЯ ПАМЯТЬ</strong>
        <div className="hardware-sensor-row"><span>Используется</span><b>{formatGB(used)}</b></div>
        <div className="hardware-sensor-row"><span>Всего доступно системе</span><b>{formatGB(total)}</b></div>
        <div className="hardware-sensor-row"><span>Свободно</span><b>{formatGB(available)}</b></div>
        <div className="hardware-sensor-row"><span>Загрузка памяти</span><b>{metrics.ram_usage_percent == null ? "—" : `${metrics.ram_usage_percent.toFixed(1)} %`}</b></div>
        {modulesDetected && (
          <div className="hardware-sensor-group">
            <strong>Обнаруженные планки</strong>
            <div className="hardware-sensor-list">
              {metrics.memory_modules.map((module, index) => (
                <div className="hardware-sensor-row" key={`${module}-${index}`}><span>{module}</span><b>SPD</b></div>
              ))}
            </div>
          </div>
        )}
        <SensorGroup
          title="Объём модулей по SPD"
          readings={metrics.memory_module_capacities_bytes}
          unit="ГБ"
          digits={2}
          divisor={1024 ** 3}
        />
        {temperaturesDetected
          ? <SensorGroup title="Температуры модулей" readings={metrics.memory_temperatures_celsius} unit="°C" />
          : <div className="hardware-sensor-row"><span>Температура модулей ОЗУ</span><b>НЕТ ДОСТУПНОГО ДАТЧИКА</b></div>}
        <SensorGroup title="Тайминги памяти (SPD)" readings={metrics.memory_timings_ns} unit="нс" digits={2} />
        <div className="hardware-details-empty">
          {temperaturesDetected
            ? "Температурные датчики модулей обнаружены."
            : modulesDetected
              ? "Планки обнаружены через SPD, но встроенный датчик температуры не найден или недоступен через SMBus."
              : "Windows показывает общий объём и загрузку ОЗУ, но SPD/SMBus пока не обнаружил отдельные планки. Без доступного термодатчика на DIMM реальную температуру модулей получить нельзя."}
        </div>
      </div>
    );
  }

  if (kind === "GPU") {
    return (
      <div className="hardware-details">
        <strong className="hardware-details-heading">ВИДЕОКАРТА NVIDIA</strong>
        <div className="hardware-sensor-row"><span>Модель</span><b>{metrics.gpu_name || "Не обнаружена"}</b></div>
        <SensorValue label="Загрузка видеокарты" value={metrics.gpu_usage_percent} unit="%" />
        <SensorValue label="Температура" value={metrics.gpu_temperature_celsius} unit="°C" />
        <SensorValue label="Частота графического ядра" value={metrics.gpu_graphics_clock_mhz} unit="МГц" />
        <SensorValue label="Частота видеопамяти" value={metrics.gpu_memory_clock_mhz} unit="МГц" />
        <SensorValue label="Потребляемая мощность" value={metrics.gpu_power_watts} unit="Вт" />
        <SensorValue label="Лимит мощности" value={metrics.gpu_power_limit_watts} unit="Вт" />
        <SensorValue label="Скорость вентилятора" value={metrics.gpu_fan_speed_percent} unit="%" />
        <SensorValue label="Загрузка контроллера памяти" value={metrics.gpu_memory_utilization_percent} unit="%" />
        <div className="hardware-sensor-row">
          <span>Выделенная видеопамять</span>
          <b>{metrics.gpu_dedicated_memory_total_bytes > 0
            ? `${formatGB(metrics.gpu_dedicated_memory_used_bytes)} / ${formatGB(metrics.gpu_dedicated_memory_total_bytes)}`
            : "—"}</b>
        </div>
        <SensorValue label="Загрузка видеопамяти" value={metrics.gpu_dedicated_memory_usage_percent} unit="%" />
        <SensorValue
          label="Занято общей памяти RAM видеокартой"
          value={metrics.gpu_shared_memory_valid ? metrics.gpu_shared_memory_used_bytes / 1024 ** 3 : null}
          unit="ГБ"
        />
        <div className="hardware-details-empty">
          Общая память — это системная оперативная память, которую Windows выделяет видеокарте. Это не физическая видеопамять GTX 1660 Ti.
          {!metrics.gpu_shared_memory_valid
            ? " Счётчик GPU Adapter Memory в Windows недоступен."
            : metrics.gpu_shared_memory_used_bytes === 0
              ? " Сейчас видеокарта не использует общую память RAM."
              : ""}
        </div>
        <div className="hardware-sensor-row">
          <span>Состояние производительности</span>
          <b>{metrics.gpu_performance_state == null ? "—" : `P${metrics.gpu_performance_state}`}</b>
        </div>
        <SensorValue label="PCIe: приём видеокарты" value={metrics.gpu_pcie_rx_bytes_per_sec == null ? null : metrics.gpu_pcie_rx_bytes_per_sec / 1024 ** 2} unit="МБ/с" />
        <SensorValue label="PCIe: передача видеокарты" value={metrics.gpu_pcie_tx_bytes_per_sec == null ? null : metrics.gpu_pcie_tx_bytes_per_sec / 1024 ** 2} unit="МБ/с" />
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
