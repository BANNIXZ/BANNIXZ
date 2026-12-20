import { ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, Cpu, Database, HardDrive, MemoryStick, Monitor, Network, Server, Thermometer, Zap } from "lucide-react";
import { quickModules } from "../config/modules";
import type { PageId } from "../types";
import type { SystemMetrics } from "../hooks/useSystemMetrics";

type Props = {
  onNavigate: (page: PageId) => void;
  metrics: SystemMetrics | null;
};

const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);
const mb = (bytes: number | null | undefined) =>
  bytes == null ? "—" : (bytes / 1024 ** 2).toFixed(1);

function MetricCard({
  label,
  value,
  unit,
  detail,
  icon: Icon,
  tone,
  progress,
  onClick,
}: {
  label: string;
  value: string;
  unit?: string;
  detail: string;
  icon: typeof Cpu;
  tone: string;
  progress?: number | null;
  onClick: () => void;
}) {
  const validProgress = progress != null && Number.isFinite(progress)
    ? Math.max(0, Math.min(100, progress))
    : null;

  return (
    <button className={`v3-metric-card tone-${tone}`} type="button" onClick={onClick}>
      <span className="v3-metric-head">
        <span className="v3-metric-icon"><Icon size={18} /></span>
        <span className="v3-metric-label">{label}</span>
        <ArrowUpRight size={15} className="v3-metric-arrow" />
      </span>
      <span className="v3-metric-reading">
        <strong>{value}</strong>
        {unit && <small>{unit}</small>}
      </span>
      <span className="v3-metric-detail">{detail}</span>
      {validProgress !== null ? (
        <span className="v3-meter"><i style={{ width: `${validProgress}%` }} /></span>
      ) : (
        <span className="v3-meter is-empty"><i /></span>
      )}
    </button>
  );
}

export function DashboardPage({ onNavigate, metrics }: Props) {
  const cpu = metrics?.cpu_usage_percent;
  const gpu = metrics?.gpu_usage_valid ? metrics.gpu_usage_percent : null;
  const ram = metrics?.ram_usage_percent;
  const gpuName = metrics?.gpu_name?.replace(/^NVIDIA\\s+/i, "") || "Видеокарта не определена";
  const ramText = metrics && metrics.ram_total_bytes > 0
    ? `${gb(metrics.ram_used_bytes)} / ${gb(metrics.ram_total_bytes)} ГБ занято`
    : "Данные памяти недоступны";
  const networkLive = metrics?.network_speed_valid === true;
  const cpuTemp = metrics?.cpu_temperature_valid ? metrics.cpu_temperature_celsius : null;
  const gpuTemp = metrics?.gpu_temperature_valid ? metrics.gpu_temperature_celsius : null;
  const readyCount = [
    cpu != null,
    gpu != null,
    ram != null,
    metrics?.disk_valid === true,
    metrics?.network_valid === true,
  ].filter(Boolean).length;

  return (
    <div className="v3-dashboard">
      <section className="v3-dashboard-banner">
        <div className="v3-banner-grid" aria-hidden="true" />
        <div className="v3-banner-copy">
          <div className="v3-live-label"><i /> СИСТЕМА В СЕТИ</div>
          <div className="v3-banner-overline">ОБЗОР РАБОЧЕЙ СТАНЦИИ</div>
          <h2>Всё под <em>контролем.</em></h2>
          <p>Текущее состояние оборудования, ресурсы и системные инструменты — в одном рабочем пространстве.</p>
          <div className="v3-banner-actions">
            <button type="button" className="v3-button-primary" onClick={() => onNavigate("monitoring")}>
              <ActivityIcon /> Открыть телеметрию <ArrowUpRight size={15} />
            </button>
            <span className="v3-banner-local"><Server size={14} /> ОБРАБОТКА НА ЭТОМ ПК</span>
          </div>
        </div>
        <div className="v3-banner-graphic" aria-hidden="true">
          <div className="v3-orbit orbit-one" />
          <div className="v3-orbit orbit-two" />
          <div className="v3-chip-mark"><span>X</span><i>CORE</i></div>
          <div className="v3-graphic-caption"><b>XEON</b><span>HARDWARE CONTROL</span></div>
        </div>
        <div className="v3-banner-index">01 <span>/</span> 05</div>
      </section>

      <section className="v3-dashboard-section">
        <div className="v3-section-heading">
          <div><span className="v3-section-overline">LIVE TELEMETRY</span><h2>Ресурсы системы</h2><p>Основные показатели текущей нагрузки</p></div>
          <button type="button" className="v3-button-quiet" onClick={() => onNavigate("monitoring")}>Полный мониторинг <ArrowUpRight size={15} /></button>
        </div>

        <div className="v3-metric-grid">
          <MetricCard label="Процессор" value={cpu == null ? "—" : cpu.toFixed(1)} unit="%" detail={cpuTemp == null ? "Температура: нет данных" : `Температура ${cpuTemp.toFixed(0)} °C`} icon={Cpu} tone="amber" progress={cpu} onClick={() => onNavigate("monitoring")} />
          <MetricCard label="Видеокарта" value={gpu == null ? "—" : gpu.toFixed(1)} unit="%" detail={gpuTemp == null ? gpuName : `${gpuName} · ${gpuTemp.toFixed(0)} °C`} icon={Monitor} tone="violet" progress={gpu} onClick={() => onNavigate("monitoring")} />
          <MetricCard label="Оперативная память" value={ram == null ? "—" : ram.toFixed(1)} unit="%" detail={ramText} icon={MemoryStick} tone="cyan" progress={ram} onClick={() => onNavigate("monitoring")} />
          <MetricCard label="Накопитель" value={metrics?.disk_valid && metrics.disk_usage_percent != null ? metrics.disk_usage_percent.toFixed(1) : "—"} unit={metrics?.disk_valid ? "%" : ""} detail={metrics?.disk_valid ? `Свободно ${gb(metrics.disk_free_bytes)} ГБ` : "Системный том недоступен"} icon={HardDrive} tone="green" progress={metrics?.disk_valid ? metrics.disk_usage_percent : null} onClick={() => onNavigate("monitoring")} />
        </div>
      </section>

      <div className="v3-dashboard-lower">
        <section className="v3-panel v3-network-panel">
          <div className="v3-panel-heading">
            <div><span className="v3-section-overline">TRAFFIC</span><h2>Сетевой канал</h2></div>
            <span className={`v3-state-pill ${metrics?.network_valid ? "is-ok" : "is-muted"}`}><i />{metrics?.network_valid ? "ПОДКЛЮЧЕНО" : "НЕТ ДАННЫХ"}</span>
          </div>
          <div className="v3-network-device"><span className="v3-device-icon"><Network size={18} /></span><span><strong>{metrics?.network_adapter_name || "Сетевой адаптер"}</strong><small>{networkLive ? "Передача данных активна" : "Ожидание статистики адаптера"}</small></span></div>
          <div className="v3-traffic-pair">
            <div><span><ArrowDownToLine size={14} /> ПРИЁМ</span><strong>{networkLive ? mb(metrics?.network_download_bytes_per_sec) : "—"} <small>МБ/с</small></strong></div>
            <div><span><ArrowUpFromLine size={14} /> ОТПРАВКА</span><strong>{networkLive ? mb(metrics?.network_upload_bytes_per_sec) : "—"} <small>МБ/с</small></strong></div>
          </div>
        </section>

        <section className="v3-panel v3-health-panel">
          <div className="v3-panel-heading">
            <div><span className="v3-section-overline">SYSTEM CHECK</span><h2>Состояние компонентов</h2></div>
            <span className="v3-health-count">{readyCount}<small> / 5</small></span>
          </div>
          <div className="v3-health-list">
            {[
              ["CPU", "Процессор", cpu != null],
              ["GPU", "Видеокарта", gpu != null],
              ["RAM", "Оперативная память", ram != null],
              ["DISK", "Накопитель", metrics?.disk_valid === true],
              ["NET", "Сеть", metrics?.network_valid === true],
            ].map(([code, name, ready]) => (
              <div className="v3-health-row" key={String(code)}>
                <span className="v3-health-code">{code}</span><strong>{name}</strong>
                <span className={`v3-health-state ${ready ? "is-ready" : "is-waiting"}`}><i />{ready ? "ДАННЫЕ ЕСТЬ" : "НЕТ ДАННЫХ"}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="v3-dashboard-section v3-modules-section">
        <div className="v3-section-heading">
          <div><span className="v3-section-overline">WORKSPACE</span><h2>Инструменты XEON HUB</h2><p>Переход к дополнительным рабочим модулям</p></div>
        </div>
        <div className="v3-module-grid">
          {quickModules.map((module, index) => {
            const Icon = module.icon;
            return (
              <button type="button" className="v3-module-tile" key={module.id} onClick={() => onNavigate(module.id)}>
                <span className={`v3-module-number`}>0{index + 1}</span>
                <span className="v3-module-icon"><Icon size={19} /></span>
                <span className="v3-module-copy"><strong>{module.name}</strong><small>{module.desc}</small><em>{module.state}</em></span>
                <ArrowUpRight size={16} className="v3-module-arrow" />
              </button>
            );
          })}
          <button type="button" className="v3-module-tile" onClick={() => onNavigate("windows")}>
            <span className="v3-module-number">05</span><span className="v3-module-icon"><Zap size={19} /></span>
            <span className="v3-module-copy"><strong>Инструменты Windows</strong><small>Системные утилиты и обслуживание ОС</small><em>ОТКРЫТЬ МОДУЛЬ</em></span><ArrowUpRight size={16} className="v3-module-arrow" />
          </button>
        </div>
      </section>
    </div>
  );
}

function ActivityIcon() {
  return <ActivitySymbol />;
}
function ActivitySymbol() {
  return <Database size={15} />;
}
