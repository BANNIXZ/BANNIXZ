import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, CheckCircle2,
  Cpu, HardDrive, MemoryStick, Monitor, Network, Server, Thermometer,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { quickModules } from "../config/modules";
import type { PageId } from "../types";
import type { SystemMetrics } from "../hooks/useSystemMetrics";

type Props = { onNavigate: (page: PageId) => void; metrics: SystemMetrics | null };
type Sample = { cpu: number | null; gpu: number | null; ram: number | null; disk: number | null };

const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);
const mb = (bytes: number | null | undefined) => bytes == null ? "—" : (bytes / 1024 ** 2).toFixed(2);
const pct = (value: number | null | undefined) => value == null ? "—" : `${value.toFixed(1)}%`;
const temp = (value: number | null | undefined) => value == null ? "Нет данных" : `${value.toFixed(0)} °C`;

function Sparkline({ values, tone }: { values: Array<number | null>; tone: string }) {
  const valid = values.filter((value): value is number => value != null && Number.isFinite(value));
  if (valid.length < 2) return <span className={`nebula-spark nebula-spark-${tone} is-empty`} />;
  const points = valid.map((value, index) => {
    const x = (index / Math.max(1, valid.length - 1)) * 112;
    const y = 33 - (Math.max(0, Math.min(100, value)) / 100) * 29;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg className={`nebula-spark nebula-spark-${tone}`} viewBox="0 0 112 36" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MetricCard({
  title, value, unit, note, icon: Icon, tone, values, onClick,
}: {
  title: string; value: string; unit?: string; note: string; icon: LucideIcon;
  tone: string; values: Array<number | null>; onClick: () => void;
}) {
  return (
    <button type="button" className={`nebula-kpi-card tone-${tone}`} onClick={onClick}>
      <div className="nebula-kpi-top">
        <span className="nebula-kpi-icon"><Icon size={18} /></span>
        <span className="nebula-kpi-label">{title}</span>
        <ArrowUpRight size={15} className="nebula-kpi-arrow" />
      </div>
      <div className="nebula-kpi-reading"><strong>{value}</strong>{unit && <small>{unit}</small>}</div>
      <div className="nebula-kpi-bottom"><span>{note}</span><Sparkline values={values} tone={tone} /></div>
    </button>
  );
}

function chartPath(samples: Sample[], key: keyof Sample, closeArea = false) {
  const total = samples.length;
  if (total < 2) return "";
  const parts: string[] = [];
  let segment: string[] = [];
  let firstX = 0;
  let lastX = 0;
  samples.forEach((sample, index) => {
    const value = sample[key];
    if (value == null || !Number.isFinite(value)) {
      if (segment.length > 1) {
        const path = segment.join(" ");
        parts.push(closeArea ? `${path} L ${lastX.toFixed(1)} 222 L ${firstX.toFixed(1)} 222 Z` : path);
      }
      segment = [];
      return;
    }
    const x = 42 + (index / (total - 1)) * 616;
    const y = 218 - (Math.max(0, Math.min(100, value)) / 100) * 174;
    if (segment.length === 0) firstX = x;
    lastX = x;
    segment.push(`${segment.length === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
  });
  if (segment.length > 1) {
    const path = segment.join(" ");
    parts.push(closeArea ? `${path} L ${lastX.toFixed(1)} 222 L ${firstX.toFixed(1)} 222 Z` : path);
  }
  return parts.join(" ");
}

function formatSensorValue(value: string) {
  return value || "—";
}

export function DashboardPage({ onNavigate, metrics }: Props) {
  const [history, setHistory] = useState<Sample[]>([]);
  useEffect(() => {
    if (!metrics) return;
    setHistory((previous) => [
      ...previous,
      {
        cpu: metrics.cpu_usage_percent,
        gpu: metrics.gpu_usage_valid ? metrics.gpu_usage_percent : null,
        ram: metrics.ram_usage_percent,
        disk: metrics.disk_valid ? metrics.disk_usage_percent : null,
      },
    ].slice(-32));
  }, [metrics]);

  const cpu = metrics?.cpu_usage_percent ?? null;
  const gpu = metrics?.gpu_usage_valid ? metrics.gpu_usage_percent : null;
  const ram = metrics?.ram_usage_percent ?? null;
  const disk = metrics?.disk_valid ? metrics.disk_usage_percent : null;
  const cpuTemp = metrics?.cpu_temperature_valid ? metrics.cpu_temperature_celsius : null;
  const gpuTemp = metrics?.gpu_temperature_valid ? metrics.gpu_temperature_celsius : null;
  const gpuName = metrics?.gpu_name || "Видеокарта не определена";
  const ramUsed = metrics ? gb(metrics.ram_used_bytes) : "—";
  const ramTotal = metrics?.ram_total_bytes ? gb(metrics.ram_total_bytes) : "—";
  const health = [
    { label: "Процессор", code: "CPU", value: cpu, icon: Cpu, tone: "violet" },
    { label: "Видеокарта", code: "GPU", value: gpu, icon: Monitor, tone: "blue" },
    { label: "Оперативная память", code: "RAM", value: ram, icon: MemoryStick, tone: "cyan" },
    { label: "Накопитель", code: "DISK", value: disk, icon: HardDrive, tone: "pink" },
  ];
  const onlineCount = health.filter((item) => item.value != null).length;

  const tableRows = useMemo(() => [
    { label: "Температура процессора", group: "CPU", value: temp(cpuTemp), icon: Thermometer, status: cpuTemp == null ? "Нет датчика" : "Доступно" },
    { label: "Температура видеокарты", group: "GPU", value: temp(gpuTemp), icon: Thermometer, status: gpuTemp == null ? "Нет датчика" : "Доступно" },
    { label: "Видеопамять", group: "GPU", value: metrics?.gpu_memory_valid ? `${gb(metrics.gpu_dedicated_memory_used_bytes)} / ${gb(metrics.gpu_dedicated_memory_total_bytes)} ГБ` : "Нет данных", icon: Monitor, status: metrics?.gpu_memory_valid ? "Доступно" : "Нет данных" },
    { label: "Оперативная память", group: "RAM", value: metrics ? `${ramUsed} / ${ramTotal} ГБ` : "—", icon: MemoryStick, status: metrics?.ram_total_bytes ? "Доступно" : "Ожидание" },
    { label: "Чтение накопителя", group: "DISK", value: metrics?.disk_io_valid ? `${mb(metrics.disk_read_bytes_per_sec)} МБ/с` : "—", icon: HardDrive, status: metrics?.disk_io_valid ? "Доступно" : "Нет данных" },
    { label: "Сетевой приём", group: "NET", value: metrics?.network_speed_valid ? `${mb(metrics.network_download_bytes_per_sec)} МБ/с` : "—", icon: ArrowDownToLine, status: metrics?.network_speed_valid ? "Активно" : "Нет данных" },
  ], [cpuTemp, gpuTemp, metrics, ramUsed, ramTotal]);

  const chartReady = history.length >= 2 && history.some((sample) => sample.cpu != null || sample.gpu != null || sample.ram != null);

  return (
    <div className="nebula-dashboard">
      <section className="nebula-welcome-row">
        <div><span className="nebula-overline">ОБЗОР РАБОЧЕЙ СТАНЦИИ</span><h2>Система под контролем</h2><p>Мониторинг компонентов, температуры и системные ресурсы в реальном времени.</p></div>
        <button type="button" className="nebula-date-chip" onClick={() => onNavigate("monitoring")}><Activity size={15} /><span>LIVE TELEMETRY</span><i /></button>
      </section>

      <section className="nebula-kpi-grid" aria-label="Основные показатели">
        <MetricCard title="Процессор" value={cpu == null ? "—" : cpu.toFixed(1)} unit="%" note={`Температура · ${temp(cpuTemp)}`} icon={Cpu} tone="violet" values={history.map((item) => item.cpu)} onClick={() => onNavigate("monitoring")} />
        <MetricCard title="Видеокарта" value={gpu == null ? "—" : gpu.toFixed(1)} unit="%" note={gpuName} icon={Monitor} tone="blue" values={history.map((item) => item.gpu)} onClick={() => onNavigate("monitoring")} />
        <MetricCard title="Оперативная память" value={ram == null ? "—" : ram.toFixed(1)} unit="%" note={metrics ? `${ramUsed} из ${ramTotal} ГБ занято` : "Ожидание данных"} icon={MemoryStick} tone="cyan" values={history.map((item) => item.ram)} onClick={() => onNavigate("monitoring")} />
        <MetricCard title="Накопитель" value={disk == null ? "—" : disk.toFixed(1)} unit={disk == null ? "" : "%"} note={metrics?.disk_valid ? `Свободно ${gb(metrics.disk_free_bytes)} ГБ` : "Системный том недоступен"} icon={HardDrive} tone="pink" values={history.map((item) => item.disk)} onClick={() => onNavigate("monitoring")} />
      </section>

      <section className="nebula-dashboard-main-grid">
        <article className="nebula-glass-card nebula-chart-card">
          <div className="nebula-card-heading">
            <div><span className="nebula-overline">HARDWARE ACTIVITY</span><h3>График нагрузки</h3><p>История значений, полученных приложением во время текущего сеанса.</p></div>
            <button type="button" className="nebula-ghost-button" onClick={() => onNavigate("monitoring")}>Подробно <ArrowUpRight size={14} /></button>
          </div>
          <div className="nebula-chart-legend">
            <span><i className="legend-cpu" /> CPU</span><span><i className="legend-gpu" /> GPU</span><span><i className="legend-ram" /> RAM</span>
            <small>{history.length ? `${history.length} ИЗМЕРЕНИЙ` : "НЕТ ИЗМЕРЕНИЙ"}</small>
          </div>
          <div className="nebula-chart-wrap">
            <svg className="nebula-load-chart" viewBox="0 0 700 260" role="img" aria-label="График загрузки процессора, видеокарты и оперативной памяти">
              <defs>
                <linearGradient id="nebulaCpuFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7958ed" stopOpacity=".28" /><stop offset="100%" stopColor="#7958ed" stopOpacity="0" /></linearGradient>
                <linearGradient id="nebulaGpuFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#48a5ff" stopOpacity=".22" /><stop offset="100%" stopColor="#48a5ff" stopOpacity="0" /></linearGradient>
                <linearGradient id="nebulaRamFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#13c5d6" stopOpacity=".18" /><stop offset="100%" stopColor="#13c5d6" stopOpacity="0" /></linearGradient>
              </defs>
              {[44, 87.5, 131, 174.5, 218].map((y) => <line key={y} x1="42" x2="658" y1={y} y2={y} className="nebula-chart-gridline" />)}
              {[0, 25, 50, 75, 100].map((value, index) => <text key={value} x="29" y={222 - index * 43.5} className="nebula-chart-axis" textAnchor="end">{value}%</text>)}
              {chartReady && <>
                <path d={chartPath(history, "cpu", true)} fill="url(#nebulaCpuFill)" />
                <path d={chartPath(history, "gpu", true)} fill="url(#nebulaGpuFill)" />
                <path d={chartPath(history, "ram", true)} fill="url(#nebulaRamFill)" />
                <path d={chartPath(history, "cpu")} className="nebula-chart-line line-cpu" />
                <path d={chartPath(history, "gpu")} className="nebula-chart-line line-gpu" />
                <path d={chartPath(history, "ram")} className="nebula-chart-line line-ram" />
              </>}
            </svg>
            {!chartReady && <div className="nebula-chart-empty"><span><Activity size={22} /></span><strong>Собираем историю телеметрии</strong><small>График заполнится после нескольких измерений.</small></div>}
          </div>
          <div className="nebula-chart-foot"><span>НАЧАЛО СЕАНСА</span><span>ТЕКУЩИЕ ДАННЫЕ <i /></span></div>
        </article>

        <article className="nebula-glass-card nebula-health-card">
          <div className="nebula-card-heading"><div><span className="nebula-overline">DEVICE OVERVIEW</span><h3>Компоненты ПК</h3></div><span className="nebula-health-total">{onlineCount}<small> / 4</small></span></div>
          <div className="nebula-health-summary"><span className="nebula-health-ring"><CheckCircle2 size={20} /></span><div><strong>{onlineCount === 4 ? "Все основные узлы на связи" : "Доступность компонентов"}</strong><small>Показания из локальных системных модулей</small></div></div>
          <div className="nebula-health-list">
            {health.map((item) => {
              const Icon = item.icon;
              const ready = item.value != null;
              return <button type="button" className="nebula-health-row" key={item.code} onClick={() => onNavigate("monitoring")}>
                <span className={`nebula-health-icon ${item.tone}`}><Icon size={15} /></span>
                <span className="nebula-health-copy"><strong>{item.label}</strong><small>{ready ? "Данные доступны" : "Нет данных"}</small></span>
                <span className="nebula-health-value">{pct(item.value)}</span>
                <span className="nebula-health-track"><i className={item.tone} style={{ width: item.value == null ? "0%" : `${Math.max(0, Math.min(100, item.value))}%` }} /></span>
              </button>;
            })}
          </div>
          <button type="button" className="nebula-card-link" onClick={() => onNavigate("monitoring")}>Открыть все датчики <ArrowUpRight size={14} /></button>
        </article>
      </section>

      <section className="nebula-dashboard-bottom-grid">
        <article className="nebula-glass-card nebula-table-card">
          <div className="nebula-card-heading"><div><span className="nebula-overline">SENSOR SNAPSHOT</span><h3>Датчики и показатели</h3><p>Последние доступные аппаратные значения.</p></div><button type="button" className="nebula-ghost-button" onClick={() => onNavigate("monitoring")}>Все датчики <ArrowUpRight size={14} /></button></div>
          <div className="nebula-data-table">
            <div className="nebula-data-table-head"><span>ПАРАМЕТР</span><span>УЗЕЛ</span><span>ЗНАЧЕНИЕ</span><span>СТАТУС</span></div>
            {tableRows.map((row) => {
              const Icon = row.icon;
              return <div className="nebula-data-row" key={row.label}>
                <span className="nebula-data-name"><i><Icon size={14} /></i>{row.label}</span>
                <span className="nebula-data-group">{row.group}</span>
                <strong>{formatSensorValue(row.value)}</strong>
                <span className={`nebula-data-status ${row.status === "Доступно" || row.status === "Активно" ? "is-ready" : "is-muted"}`}><i />{row.status}</span>
              </div>;
            })}
          </div>
        </article>

        <article className="nebula-glass-card nebula-network-card">
          <div className="nebula-card-heading"><div><span className="nebula-overline">NETWORK TRAFFIC</span><h3>Сетевой канал</h3></div><Network size={18} className="nebula-card-heading-icon" /></div>
          <div className="nebula-network-device"><span className="nebula-network-icon"><Network size={18} /></span><div><strong>{metrics?.network_adapter_name || "Сетевой адаптер"}</strong><small>{metrics?.network_valid ? "Подключение активно" : "Нет данных адаптера"}</small></div></div>
          <div className="nebula-network-stats">
            <div><span><ArrowDownToLine size={14} /> ПРИЁМ</span><strong>{metrics?.network_speed_valid ? mb(metrics.network_download_bytes_per_sec) : "—"} <small>МБ/с</small></strong></div>
            <div><span><ArrowUpFromLine size={14} /> ОТПРАВКА</span><strong>{metrics?.network_speed_valid ? mb(metrics.network_upload_bytes_per_sec) : "—"} <small>МБ/с</small></strong></div>
          </div>
          <div className="nebula-network-totals"><span>Получено <b>{metrics ? gb(metrics.network_received_total_bytes) : "—"} ГБ</b></span><span>Отправлено <b>{metrics ? gb(metrics.network_sent_total_bytes) : "—"} ГБ</b></span></div>
        </article>
      </section>

      <section className="nebula-modules-section">
        <div className="nebula-section-title"><div><span className="nebula-overline">WORKSPACE</span><h3>Инструменты XEON HUB</h3></div></div>
        <div className="nebula-module-grid">
          {quickModules.map((module) => {
            const Icon = module.icon;
            return <button type="button" className="nebula-module-card" key={module.id} onClick={() => onNavigate(module.id)}>
              <span className="nebula-module-icon"><Icon size={18} /></span><span className="nebula-module-copy"><strong>{module.name}</strong><small>{module.desc}</small><em>{module.state}</em></span><ArrowUpRight size={15} />
            </button>;
          })}
        </div>
      </section>
    </div>
  );
}
