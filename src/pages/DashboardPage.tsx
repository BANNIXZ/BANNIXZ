import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Cpu,
  FolderOpen,
  Gamepad2,
  HardDrive,
  MemoryStick,
  Monitor,
  Network,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Volume2,
  WandSparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PerformanceMode } from "../App";
import { HardwareHero } from "../components/dashboard/HardwareHero";
import type { MonitoringSectionKey } from "../config/navigation";
import type { SystemMetrics } from "../hooks/useSystemMetrics";
import { useSmoothNumber } from "../hooks/useSmoothNumber";
import type { PageId } from "../types";

type Props = {
  onNavigate: (page: PageId, section?: MonitoringSectionKey) => void;
  metrics: SystemMetrics | null;
  performanceMode: PerformanceMode;
};

type Sample = {
  cpu: number | null;
  gpu: number | null;
  ram: number | null;
  netBytesPerSec: number | null;
};

type ChartMode = "cpu-gpu" | "cpu-ram" | "all";
type DonutMode = "resources" | "disk";

type DeviceRow = {
  id: string;
  name: string;
  subtitle: string;
  kind: "disk" | "network";
  capacity: string;
  speed: string;
  temperature: string;
  active: boolean;
  targetSection: MonitoringSectionKey;
};

const formatGB = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);

const formatSpeed = (bytesPerSec: number | null | undefined) => {
  if (bytesPerSec == null || !Number.isFinite(bytesPerSec)) return "—";
  const mb = bytesPerSec / 1024 ** 2;
  if (mb >= 0.1) return `${mb.toFixed(2)} МБ/с`;
  const kb = bytesPerSec / 1024;
  return `${kb.toFixed(0)} КБ/с`;
};

// Восстановленные модули-заглушки приложения
const dashboardModules: {
  id: PageId;
  name: string;
  desc: string;
  tag: string;
  icon: LucideIcon;
}[] = [
  {
    id: "gaming",
    name: "Игровой центр",
    desc: "Библиотека игр, оверлей частоты кадров и пресеты GPU",
    tag: "В РАЗРАБОТКЕ",
    icon: Gamepad2,
  },
  {
    id: "ai",
    name: "ИИ-помощник",
    desc: "Локальные нейросетевые подсказки и оптимизация сценариев",
    tag: "В РАЗРАБОТКЕ",
    icon: Sparkles,
  },
  {
    id: "audio",
    name: "Звук / Аудио",
    desc: "Устройства вывода звука, микрофоны и эквалайзер",
    tag: "В РАЗРАБОТКЕ",
    icon: Volume2,
  },
  {
    id: "files",
    name: "Файловый центр",
    desc: "Быстрый поиск тяжелых файлов и анализ накопителей",
    tag: "В РАЗРАБОТКЕ",
    icon: FolderOpen,
  },
  {
    id: "automation",
    name: "Автоматизация",
    desc: "Сценарии запуска, очистка мусора и фоновые триггеры",
    tag: "В РАЗРАБОТКЕ",
    icon: WandSparkles,
  },
  {
    id: "windows",
    name: "Инструменты Windows",
    desc: "Службы, автозагрузка, реестр и системная диагностика",
    tag: "СКОРО",
    icon: ShieldCheck,
  },
];

function Sparkline({
  values,
  tone,
  maxOverride,
}: {
  values: Array<number | null>;
  tone: string;
  maxOverride?: number;
}) {
  const valid = values.filter(
    (value): value is number => value != null && Number.isFinite(value)
  );
  if (valid.length < 2) {
    return <span className={`bento-spark tone-${tone} is-empty`} />;
  }

  const ceiling = maxOverride ?? 100;
  const points = valid
    .map((value, index) => {
      const x = (index / Math.max(1, valid.length - 1)) * 108;
      const normalized = ceiling > 0 ? Math.max(0, Math.min(1, value / ceiling)) : 0;
      const y = 31 - normalized * 27;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      className={`bento-spark tone-${tone}`}
      viewBox="0 0 108 34"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function KpiCard({
  title,
  value,
  unit,
  badge,
  meta,
  icon: Icon,
  tone,
  values,
  maxOverride,
  onClick,
}: {
  title: string;
  value: string;
  unit?: string;
  badge: string;
  meta: string;
  icon: LucideIcon;
  tone: string;
  values: Array<number | null>;
  maxOverride?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="bento-kpi-card transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 active:scale-95"
      onClick={onClick}
    >
      <div className="bento-kpi-top">
        <span className="bento-kpi-title-group">
          <span className="bento-kpi-icon">
            <Icon size={18} />
          </span>
          <span className="bento-kpi-label">{title}</span>
        </span>
        <span className="bento-kpi-badge whitespace-nowrap">{badge}</span>
      </div>

      <div className="bento-kpi-reading">
        <strong>{value}</strong>
        {unit && <small>{unit}</small>}
      </div>

      <div className="bento-kpi-bottom">
        <span className="bento-kpi-meta">{meta}</span>
        <Sparkline values={values} tone={tone} maxOverride={maxOverride} />
      </div>
    </button>
  );
}

type ChartPoint = { x: number; y: number };

function buildSmoothSeries(
  samples: Sample[],
  selector: (sample: Sample) => number | null
): { linePath: string; areaPath: string; points: ChartPoint[] } {
  const total = samples.length;
  if (total < 2) return { linePath: "", areaPath: "", points: [] };

  const leftX = 44;
  const width = 620;
  const topY = 18;
  const baseY = 208;
  const height = baseY - topY;
  const clampY = (y: number) => Math.max(topY, Math.min(baseY, y));

  const segments: ChartPoint[][] = [];
  let current: ChartPoint[] = [];

  samples.forEach((sample, index) => {
    const raw = selector(sample);
    if (raw == null || !Number.isFinite(raw)) {
      if (current.length > 1) segments.push(current);
      current = [];
      return;
    }
    const x = leftX + (index / (total - 1)) * width;
    const pct = Math.max(0, Math.min(100, raw));
    const y = baseY - (pct / 100) * height;
    current.push({ x, y });
  });

  if (current.length > 1) segments.push(current);

  const lineParts: string[] = [];
  const areaParts: string[] = [];
  const allPoints: ChartPoint[] = [];

  for (const pts of segments) {
    allPoints.push(...pts);
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }

    lineParts.push(d);
    const first = pts[0];
    const last = pts[pts.length - 1];
    areaParts.push(`${d} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`);
  }

  return {
    linePath: lineParts.join(" "),
    areaPath: areaParts.join(" "),
    points: allPoints,
  };
}

export function DashboardPage({ onNavigate, metrics, performanceMode }: Props) {
  const [history, setHistory] = useState<Sample[]>([]);
  const [chartMode, setChartMode] = useState<ChartMode>("cpu-gpu");
  const [donutMode, setDonutMode] = useState<DonutMode>("resources");

  useEffect(() => {
    if (!metrics) return;

    const netTotalSpeed =
      metrics.network_speed_valid &&
      metrics.network_download_bytes_per_sec != null &&
      metrics.network_upload_bytes_per_sec != null
        ? metrics.network_download_bytes_per_sec +
          metrics.network_upload_bytes_per_sec
        : null;

    setHistory((previous) =>
      [
        ...previous,
        {
          cpu: metrics.cpu_usage_percent,
          gpu: metrics.gpu_usage_valid ? metrics.gpu_usage_percent : null,
          ram: metrics.ram_usage_percent,
          netBytesPerSec: netTotalSpeed,
        },
      ].slice(-28)
    );
  }, [metrics]);

  const rawCpu = metrics?.cpu_usage_percent ?? null;
  const rawGpu = metrics?.gpu_usage_valid ? metrics.gpu_usage_percent : null;
  const rawRam = metrics?.ram_usage_percent ?? null;
  const rawCpuTemp = metrics?.cpu_temperature_valid
    ? metrics.cpu_temperature_celsius
    : null;
  const rawGpuTemp = metrics?.gpu_temperature_valid
    ? metrics.gpu_temperature_celsius
    : null;

  const rawRamUsedBytes =
    metrics && metrics.ram_total_bytes > 0 ? metrics.ram_used_bytes : null;
  const rawVramUsedBytes = metrics?.gpu_memory_valid
    ? metrics.gpu_dedicated_memory_used_bytes
    : null;
  const rawNetDown = metrics?.network_speed_valid
    ? metrics.network_download_bytes_per_sec
    : null;
  const rawNetUp = metrics?.network_speed_valid
    ? metrics.network_upload_bytes_per_sec
    : null;

  const cpu = useSmoothNumber(rawCpu, { performanceMode });
  const gpu = useSmoothNumber(rawGpu, { performanceMode });
  const ram = useSmoothNumber(rawRam, { performanceMode });
  const cpuTemp = useSmoothNumber(rawCpuTemp, { performanceMode });
  const gpuTemp = useSmoothNumber(rawGpuTemp, { performanceMode });
  const smoothRamUsedBytes = useSmoothNumber(rawRamUsedBytes, { performanceMode });
  const smoothVramUsedBytes = useSmoothNumber(rawVramUsedBytes, { performanceMode });
  const netDown = useSmoothNumber(rawNetDown, { performanceMode });
  const netUp = useSmoothNumber(rawNetUp, { performanceMode });

  const ramUsedGB = smoothRamUsedBytes != null ? formatGB(smoothRamUsedBytes) : "—";
  const ramTotalGB = metrics?.ram_total_bytes
    ? formatGB(metrics.ram_total_bytes)
    : "—";
  const ramFreeGB =
    metrics?.ram_total_bytes && smoothRamUsedBytes != null
      ? formatGB(Math.max(0, metrics.ram_total_bytes - smoothRamUsedBytes))
      : null;

  const vramUsedGB =
    smoothVramUsedBytes != null ? formatGB(smoothVramUsedBytes) : null;
  const vramTotalGB = metrics?.gpu_memory_valid
    ? formatGB(metrics.gpu_dedicated_memory_total_bytes)
    : null;

  const netSparkMax = useMemo(() => {
    const maxSample = history.reduce((max, item) => {
      if (item.netBytesPerSec == null) return max;
      return Math.max(max, item.netBytesPerSec);
    }, 0);
    return Math.max(maxSample, 1024 * 1024);
  }, [history]);

  const cpuSeries = useMemo(
    () => buildSmoothSeries(history, (s) => s.cpu),
    [history]
  );
  const gpuSeries = useMemo(
    () => buildSmoothSeries(history, (s) => s.gpu),
    [history]
  );
  const ramSeries = useMemo(
    () => buildSmoothSeries(history, (s) => s.ram),
    [history]
  );

  const showCpu = true;
  const showGpu = chartMode === "cpu-gpu" || chartMode === "all";
  const showRam = chartMode === "cpu-ram" || chartMode === "all";

  const chartReady =
    history.length >= 2 &&
    history.some(
      (sample) =>
        sample.cpu != null ||
        (showGpu && sample.gpu != null) ||
        (showRam && sample.ram != null)
    );

  // Кольцевая диаграмма Donut
  const donutData = useMemo(() => {
    if (donutMode === "disk") {
      const hasDisk = Boolean(metrics?.disk_valid && metrics.disk_total_bytes > 0);
      if (!hasDisk || !metrics) {
        return {
          centerLabel: "Диск",
          centerValue: "—",
          items: [
            { label: "Занято", share: 0, display: "—", color: "#38bdf8" },
            { label: "Свободно", share: 0, display: "—", color: "#0284c7" },
          ],
        };
      }

      const usedPct =
        metrics.disk_usage_percent ??
        (metrics.disk_used_bytes / metrics.disk_total_bytes) * 100;
      const freePct = Math.max(0, 100 - usedPct);

      return {
        centerLabel: "Всего",
        centerValue: `${formatGB(metrics.disk_total_bytes)} ГБ`,
        items: [
          {
            label: "Занято",
            share: usedPct,
            display: `${formatGB(metrics.disk_used_bytes)} ГБ`,
            color: "#38bdf8",
          },
          {
            label: "Свободно",
            share: freePct,
            display: `${formatGB(metrics.disk_free_bytes)} ГБ`,
            color: "#0284c7",
          },
        ],
      };
    }

    const vramPct =
      metrics?.gpu_memory_valid &&
      metrics.gpu_dedicated_memory_total_bytes > 0 &&
      smoothVramUsedBytes != null
        ? (smoothVramUsedBytes / metrics.gpu_dedicated_memory_total_bytes) * 100
        : null;

    const rawItems = [
      { label: "CPU", value: cpu, color: "#38bdf8" },
      { label: "GPU", value: gpu, color: "#0284c7" },
      { label: "RAM", value: ram, color: "#2dd4bf" },
      { label: "VRAM", value: vramPct, color: "#94a3b8" },
    ];

    const available = rawItems.filter(
      (item): item is { label: string; value: number; color: string } =>
        item.value != null && Number.isFinite(item.value)
    );
    const sum = available.reduce((acc, item) => acc + Math.max(item.value, 1), 0);
    const avg =
      available.length > 0
        ? available.reduce((acc, item) => acc + item.value, 0) / available.length
        : null;

    return {
      centerLabel: "Средняя",
      centerValue: avg == null ? "—" : `${avg.toFixed(0)}%`,
      items: rawItems.map((item) => ({
        label: item.label,
        share:
          item.value != null && sum > 0
            ? (Math.max(item.value, 1) / sum) * 100
            : 0,
        display: item.value == null ? "—" : `${item.value.toFixed(0)}%`,
        color: item.color,
      })),
    };
  }, [cpu, donutMode, gpu, metrics, ram, smoothVramUsedBytes]);

  const donutCircumference = 2 * Math.PI * 66;

  // Таблица накопителей и сетевых каналов
  const deviceRows = useMemo<DeviceRow[]>(() => {
    const rows: DeviceRow[] = [];

    const diskActive = Boolean(metrics?.disk_valid);
    const diskIoText = metrics?.disk_io_valid
      ? `${formatSpeed(metrics.disk_read_bytes_per_sec)} / ${formatSpeed(metrics.disk_write_bytes_per_sec)}`
      : "—";

    rows.push({
      id: "system-volume",
      name: "Системный том Windows",
      subtitle: "Локальный диск",
      kind: "disk",
      capacity:
        diskActive && metrics
          ? `Свободно ${formatGB(metrics.disk_free_bytes)} / ${formatGB(metrics.disk_total_bytes)} ГБ`
          : "Недоступен",
      speed: diskIoText,
      temperature:
        metrics?.disk_temperature_valid && metrics.disk_temperature_celsius != null
          ? `${metrics.disk_temperature_celsius.toFixed(0)} °C`
          : "—",
      active: diskActive,
      targetSection: "DISK",
    });

    if (metrics) {
      const healthMap = new Map(
        metrics.drive_health.map((item) => [item.name, item.value])
      );
      const hoursMap = new Map(
        metrics.drive_power_on_hours.map((item) => [item.name, item.value])
      );

      const physicalDriveNames = Array.from(
        new Set([
          ...metrics.drive_temperatures_celsius.map((item) => item.name),
          ...metrics.drive_health.map((item) => item.name),
        ])
      );

      physicalDriveNames.forEach((driveName, idx) => {
        const tempEntry = metrics.drive_temperatures_celsius.find(
          (item) => item.name === driveName
        );
        const health = healthMap.get(driveName);
        const hours = hoursMap.get(driveName);

        const infoParts: string[] = [];
        if (health != null && Number.isFinite(health)) {
          infoParts.push(`Ресурс ${health.toFixed(0)}%`);
        }
        if (hours != null && Number.isFinite(hours)) {
          infoParts.push(`${hours.toFixed(0)} ч`);
        }

        rows.push({
          id: `physical-drive-${idx}-${driveName}`,
          name: driveName,
          subtitle: "Накопитель SMART",
          kind: "disk",
          capacity: infoParts.length > 0 ? infoParts.join(" · ") : "SMART активен",
          speed: diskIoText,
          temperature:
            tempEntry != null && Number.isFinite(tempEntry.value)
              ? `${tempEntry.value.toFixed(0)} °C`
              : "—",
          active: true,
          targetSection: "DISK",
        });
      });
    }

    const netActive = Boolean(metrics?.network_valid);
    rows.push({
      id: "primary-network",
      name: metrics?.network_adapter_name || "Сетевой адаптер",
      subtitle: netActive ? "Активный канал" : "Нет подключения",
      kind: "network",
      capacity: metrics
        ? `↓ ${formatGB(metrics.network_received_total_bytes)} / ↑ ${formatGB(metrics.network_sent_total_bytes)} ГБ`
        : "—",
      speed: metrics?.network_speed_valid
        ? `↓ ${formatSpeed(metrics.network_download_bytes_per_sec)} / Отдача ${formatSpeed(metrics.network_upload_bytes_per_sec)}`
        : "—",
      temperature: "—",
      active: netActive,
      targetSection: "NET",
    });

    return rows;
  }, [metrics]);

  return (
    <div className="bento-dashboard">
      {/* Живой центральный блок кулеров железа */}
      <HardwareHero
        metrics={metrics}
        performanceMode={performanceMode}
        onNavigate={onNavigate}
      />

      {/* Верхний ряд: 4 KPI-карточки */}
      <section className="bento-kpi-grid" aria-label="Ключевые показатели">
        <KpiCard
          title="CPU"
          value={cpu == null ? "—" : cpu.toFixed(1)}
          unit={cpu == null ? "" : "%"}
          badge={cpuTemp == null ? "Нет °C" : `${cpuTemp.toFixed(0)} °C`}
          meta={
            cpuTemp == null
              ? "Датчик °C недоступен"
              : `Нагрев ${cpuTemp.toFixed(0)} °C`
          }
          icon={Cpu}
          tone="cyan"
          values={history.map((item) => item.cpu)}
          onClick={() => onNavigate("monitoring", "CPU")}
        />

        <KpiCard
          title="RAM"
          value={ramUsedGB}
          unit={metrics?.ram_total_bytes ? `из ${ramTotalGB} ГБ` : ""}
          badge={ram == null ? "—" : `${ram.toFixed(0)}%`}
          meta={
            ramFreeGB != null
              ? `Свободно ${ramFreeGB} ГБ`
              : "Ожидание данных"
          }
          icon={MemoryStick}
          tone="emerald"
          values={history.map((item) => item.ram)}
          onClick={() => onNavigate("monitoring", "RAM")}
        />

        <KpiCard
          title="GPU"
          value={gpu == null ? "—" : gpu.toFixed(1)}
          unit={gpu == null ? "" : "%"}
          badge={gpuTemp == null ? "Нет °C" : `${gpuTemp.toFixed(0)} °C`}
          meta={
            vramUsedGB && vramTotalGB
              ? `VRAM ${vramUsedGB} / ${vramTotalGB} ГБ`
              : metrics?.gpu_name || "Нет датчика"
          }
          icon={Monitor}
          tone="blue"
          values={history.map((item) => item.gpu)}
          onClick={() => onNavigate("monitoring", "GPU")}
        />

        <KpiCard
          title="Сеть"
          value={netDown == null ? "—" : formatSpeed(netDown)}
          badge={metrics?.network_valid ? "Онлайн" : "Офлайн"}
          meta={
            netUp == null
              ? "Отдача недоступна"
              : `Отдача ${formatSpeed(netUp)}`
          }
          icon={Network}
          tone="cyan"
          values={history.map((item) => item.netBytesPerSec)}
          maxOverride={netSparkMax}
          onClick={() => onNavigate("monitoring", "NET")}
        />
      </section>

      {/* Средний ряд: 2/3 линейный график + 1/3 Donut диаграмма */}
      <section className="bento-main-grid">
        <article className="nebula-glass-card bento-chart-card transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
          <div className="nebula-card-heading">
            <div>
              <span className="nebula-overline">Динамика нагрузки</span>
              <h3>История нагрузки оборудования</h3>
            </div>

            <div className="bento-metric-tabs" role="tablist" aria-label="Метрики графика">
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === "cpu-gpu"}
                className={`bento-metric-tab whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${chartMode === "cpu-gpu" ? "is-active" : ""}`}
                onClick={() => setChartMode("cpu-gpu")}
              >
                CPU + GPU
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === "cpu-ram"}
                className={`bento-metric-tab whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${chartMode === "cpu-ram" ? "is-active" : ""}`}
                onClick={() => setChartMode("cpu-ram")}
              >
                CPU + RAM
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === "all"}
                className={`bento-metric-tab whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${chartMode === "all" ? "is-active" : ""}`}
                onClick={() => setChartMode("all")}
              >
                Все
              </button>
            </div>
          </div>

          <div className="bento-chart-legend">
            {showCpu && (
              <span>
                <i style={{ background: "#38bdf8" }} /> CPU
              </span>
            )}
            {showGpu && (
              <span>
                <i style={{ background: "#0284c7" }} /> GPU
              </span>
            )}
            {showRam && (
              <span>
                <i style={{ background: "#2dd4bf" }} /> RAM
              </span>
            )}
            <small>
              {history.length > 0
                ? `Точек: ${history.length}`
                : "Сбор данных"}
            </small>
          </div>

          <div className="bento-chart-wrap">
            <svg
              className="bento-load-chart"
              viewBox="0 0 680 232"
              role="img"
              aria-label="Плавный график нагрузки оборудования"
            >
              <defs>
                <linearGradient id="bentoCpuFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="bentoGpuFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="bentoRamFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[18, 65.5, 113, 160.5, 208].map((y) => (
                <line
                  key={y}
                  x1="44"
                  x2="664"
                  y1={y}
                  y2={y}
                  className="bento-chart-gridline"
                />
              ))}

              {[100, 75, 50, 25, 0].map((val, idx) => (
                <text
                  key={val}
                  x="34"
                  y={22 + idx * 47.5}
                  className="bento-chart-axis"
                  textAnchor="end"
                >
                  {val}%
                </text>
              ))}

              {chartReady && (
                <>
                  {showCpu && cpuSeries.areaPath && (
                    <path d={cpuSeries.areaPath} fill="url(#bentoCpuFill)" />
                  )}
                  {showGpu && gpuSeries.areaPath && (
                    <path d={gpuSeries.areaPath} fill="url(#bentoGpuFill)" />
                  )}
                  {showRam && ramSeries.areaPath && (
                    <path d={ramSeries.areaPath} fill="url(#bentoRamFill)" />
                  )}

                  {showCpu && cpuSeries.linePath && (
                    <path
                      d={cpuSeries.linePath}
                      className="bento-chart-line"
                      stroke="#38bdf8"
                    />
                  )}
                  {showGpu && gpuSeries.linePath && (
                    <path
                      d={gpuSeries.linePath}
                      className="bento-chart-line"
                      stroke="#0284c7"
                    />
                  )}
                  {showRam && ramSeries.linePath && (
                    <path
                      d={ramSeries.linePath}
                      className="bento-chart-line"
                      stroke="#2dd4bf"
                    />
                  )}

                  {showCpu &&
                    cpuSeries.points.map((pt, i) =>
                      i % 2 === 0 || i === cpuSeries.points.length - 1 ? (
                        <circle
                          key={`cpu-pt-${i}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={i === cpuSeries.points.length - 1 ? 4 : 2.6}
                          className="bento-chart-dot"
                          stroke="#38bdf8"
                        />
                      ) : null
                    )}

                  {showGpu &&
                    gpuSeries.points.map((pt, i) =>
                      i % 2 === 0 || i === gpuSeries.points.length - 1 ? (
                        <circle
                          key={`gpu-pt-${i}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={i === gpuSeries.points.length - 1 ? 4 : 2.6}
                          className="bento-chart-dot"
                          stroke="#0284c7"
                        />
                      ) : null
                    )}
                </>
              )}
            </svg>

            {!chartReady && (
              <div className="bento-chart-empty">
                <Activity size={24} />
                <strong>Собираем историю телеметрии</strong>
                <small>График появится после получения нескольких отсчётов.</small>
              </div>
            )}
          </div>
        </article>

        <article className="nebula-glass-card bento-donut-card transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
          <div className="nebula-card-heading">
            <div>
              <span className="nebula-overline">Распределение</span>
              <h3>{donutMode === "resources" ? "Ресурсы" : "Диск"}</h3>
            </div>

            <div className="bento-metric-tabs" role="tablist" aria-label="Режим диаграммы">
              <button
                type="button"
                role="tab"
                aria-selected={donutMode === "resources"}
                className={`bento-metric-tab whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${donutMode === "resources" ? "is-active" : ""}`}
                onClick={() => setDonutMode("resources")}
              >
                Узлы
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={donutMode === "disk"}
                className={`bento-metric-tab whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${donutMode === "disk" ? "is-active" : ""}`}
                onClick={() => setDonutMode("disk")}
              >
                Диск
              </button>
            </div>
          </div>

          <div className="bento-donut-wrap">
            <svg className="bento-donut-svg" viewBox="0 0 180 180" aria-hidden="true">
              <circle
                cx="90"
                cy="90"
                r="66"
                fill="none"
                stroke="var(--nebula-line)"
                strokeWidth="22"
              />
              {(() => {
                let accumulated = 0;
                return donutData.items.map((item) => {
                  const segmentLength = (item.share / 100) * donutCircumference;
                  const gap = item.share > 0 ? 3 : 0;
                  const dashLength = Math.max(0, segmentLength - gap);
                  const offset = -accumulated;
                  accumulated += segmentLength;

                  if (dashLength <= 0) return null;

                  return (
                    <circle
                      key={item.label}
                      cx="90"
                      cy="90"
                      r="66"
                      fill="none"
                      stroke={item.color}
                      strokeWidth="22"
                      strokeLinecap="butt"
                      strokeDasharray={`${dashLength} ${donutCircumference - dashLength}`}
                      strokeDashoffset={offset}
                      className="bento-donut-segment"
                    />
                  );
                });
              })()}
            </svg>

            <div className="bento-donut-center">
              <span>{donutData.centerLabel}</span>
              <strong>{donutData.centerValue}</strong>
            </div>
          </div>

          <div className="bento-donut-legend">
            {donutData.items.map((item) => (
              <div className="bento-donut-row" key={item.label}>
                <span
                  className="bento-donut-dot"
                  style={{ background: item.color }}
                />
                <span className="bento-donut-label">{item.label}</span>
                <div className="bento-donut-bar-wrap">
                  <span className="bento-donut-track">
                    <i
                      style={{
                        width: `${Math.max(0, Math.min(100, item.share))}%`,
                        background: item.color,
                      }}
                    />
                  </span>
                  <span className="bento-donut-val">{item.display}</span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Восстановленная секция модулей экосистемы BANNIXZ HUB */}
      <section className="nebula-glass-card">
        <div className="nebula-card-heading">
          <div>
            <span className="nebula-overline">Экосистема BANNIXZ</span>
            <h3>Модули и расширения</h3>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 mt-3.5">
          {dashboardModules.map((module) => {
            const Icon = module.icon;
            return (
              <button
                key={module.id}
                type="button"
                className="group relative flex items-center gap-3.5 p-3.5 rounded-2xl border border-[var(--nebula-panel-border)] bg-[var(--nebula-panel-soft)] text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-[var(--nebula-panel-border-glow)] hover:bg-[var(--nebula-panel-hover)] active:scale-95"
                onClick={() => onNavigate(module.id)}
              >
                <div className="grid place-items-center w-11 h-11 shrink-0 rounded-xl border border-[var(--nebula-line)] bg-[var(--nebula-panel)] text-[var(--nebula-ink)] transition-colors group-hover:border-[var(--nebula-panel-border-glow)]">
                  <Icon size={20} strokeWidth={1.8} />
                </div>
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[13.5px] font-bold text-[var(--nebula-ink)] truncate">
                      {module.name}
                    </strong>
                    <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full border border-[var(--nebula-line)] bg-[var(--nebula-panel)] text-[var(--nebula-muted)] whitespace-nowrap">
                      {module.tag}
                    </span>
                  </div>
                  <span className="text-[11.5px] text-[var(--nebula-muted)] line-clamp-1 leading-snug">
                    {module.desc}
                  </span>
                </div>
                <ArrowUpRight
                  size={15}
                  className="text-[var(--nebula-faint)] transition-transform duration-200 group-hover:text-[var(--nebula-ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Нижний ряд: широкая таблица накопителей и сети */}
      <section className="nebula-glass-card bento-table-card">
        <div className="nebula-card-heading">
          <div>
            <span className="nebula-overline">Устройства и каналы</span>
            <h3>Накопители и сетевые адаптеры</h3>
          </div>

          <button
            type="button"
            className="nebula-ghost-button rounded-full whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-95"
            onClick={() => onNavigate("monitoring", "DISK")}
          >
            Все датчики
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="bento-table-wrap">
          <table className="bento-table">
            <thead>
              <tr>
                <th>Устройство</th>
                <th>Свободно / Ресурс</th>
                <th>Скорость</th>
                <th>Температура</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {deviceRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onNavigate("monitoring", row.targetSection)}
                  style={{ cursor: "pointer" }}
                >
                  <td>
                    <div className="bento-device-cell">
                      <span className="bento-device-avatar">
                        {row.kind === "disk" ? (
                          <HardDrive size={16} />
                        ) : (
                          <Network size={16} />
                        )}
                      </span>
                      <span className="bento-device-copy">
                        <strong>{row.name}</strong>
                        <small>{row.subtitle}</small>
                      </span>
                    </div>
                  </td>
                  <td>{row.capacity}</td>
                  <td>{row.speed}</td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Thermometer size={14} className="opacity-70" />
                      {row.temperature}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`bento-status-badge ${row.active ? "is-active" : "is-muted"}`}
                    >
                      <i />
                      {row.active ? "Активен" : "Недоступен"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}