import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Cpu, Monitor, Thermometer } from "lucide-react";
import type { PerformanceMode } from "../../App";
import type { MonitoringSectionKey } from "../../config/navigation";
import type { SystemMetrics } from "../../hooks/useSystemMetrics";
import { useSmoothNumber } from "../../hooks/useSmoothNumber";
import type { PageId } from "../../types";

type HardwareHeroProps = {
  metrics: SystemMetrics | null;
  performanceMode: PerformanceMode;
  onNavigate: (page: PageId, section?: MonitoringSectionKey) => void;
};

type RgbTuple = [number, number, number];

// Благородная стальная палитра: холодный лёд -> небесная сталь -> тёплый янтарный нагрев
const COLD_ICE: RgbTuple = [56, 189, 248]; // #38BDF8
const STEEL_BLUE: RgbTuple = [125, 211, 252]; // #7DD3FC
const WARM_AMBER: RgbTuple = [251, 146, 60]; // #FB923C

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function mixRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = clamp01(t);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function computeThermalRgb(heatRatio: number): string {
  const t = clamp01(heatRatio);
  const rgb =
    t < 0.5
      ? mixRgb(COLD_ICE, STEEL_BLUE, t * 2)
      : mixRgb(STEEL_BLUE, WARM_AMBER, (t - 0.5) * 2);
  return `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`;
}

function computeHeatFactor(
  temperature: number | null,
  usage: number | null
): number {
  const tempHeat =
    temperature != null ? clamp01((temperature - 36) / 46) : null;
  const usageHeat = usage != null ? clamp01(usage / 100) : null;

  if (tempHeat !== null && usageHeat !== null) {
    return clamp01(tempHeat * 0.72 + usageHeat * 0.28);
  }
  if (tempHeat !== null) return tempHeat;
  if (usageHeat !== null) return usageHeat;
  return 0.12;
}

function computeFanDegreesPerSecond(
  temperature: number | null,
  usage: number | null,
  explicitFanPercent?: number | null
): number {
  if (explicitFanPercent != null && Number.isFinite(explicitFanPercent)) {
    const normalized = clamp01(explicitFanPercent / 100);
    return 110 + normalized * 680;
  }

  const hasTelemetry = temperature !== null || usage !== null;
  if (!hasTelemetry) {
    return 95;
  }

  const intensity = computeHeatFactor(temperature, usage);
  return 120 + intensity * 640;
}

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function buildFanBlades(
  bladeCount: number,
  cx: number,
  cy: number,
  innerR: number,
  outerR: number
): string[] {
  const paths: string[] = [];
  const step = (Math.PI * 2) / bladeCount;

  for (let i = 0; i < bladeCount; i += 1) {
    const a0 = i * step;
    const a1 = a0 + step * 0.52;
    const aMid = a0 + step * 0.34;

    const x0 = cx + Math.cos(a0) * innerR;
    const y0 = cy + Math.sin(a0) * innerR;

    const cx1 = cx + Math.cos(aMid) * (outerR * 0.74);
    const cy1 = cy + Math.sin(aMid) * (outerR * 0.74);

    const x1 = cx + Math.cos(a1) * outerR;
    const y1 = cy + Math.sin(a1) * outerR;

    const x2 = cx + Math.cos(a1 + step * 0.22) * (outerR * 0.96);
    const y2 = cy + Math.sin(a1 + step * 0.22) * (outerR * 0.96);

    const cx2 = cx + Math.cos(aMid + step * 0.26) * (outerR * 0.62);
    const cy2 = cy + Math.sin(aMid + step * 0.26) * (outerR * 0.62);

    const x3 = cx + Math.cos(a0 + step * 0.26) * innerR;
    const y3 = cy + Math.sin(a0 + step * 0.26) * innerR;

    paths.push(
      `M ${x0.toFixed(2)} ${y0.toFixed(2)} Q ${cx1.toFixed(2)} ${cy1.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} Q ${cx2.toFixed(2)} ${cy2.toFixed(2)} ${x3.toFixed(2)} ${y3.toFixed(2)} Z`
    );
  }

  return paths;
}

const CPU_BLADES = buildFanBlades(9, 124, 138, 16, 51);
const GPU_LEFT_BLADES = buildFanBlades(7, 272, 184, 11, 33);
const GPU_RIGHT_BLADES = buildFanBlades(7, 366, 184, 11, 33);

function HardwareHeroComponent({
  metrics,
  performanceMode,
  onNavigate,
}: HardwareHeroProps) {
  const cpuFanRef = useRef<SVGGElement | null>(null);
  const gpuFanLeftRef = useRef<SVGGElement | null>(null);
  const gpuFanRightRef = useRef<SVGGElement | null>(null);

  const [prefersReducedMotion, setPrefersReducedMotion] =
    useState<boolean>(readReducedMotion);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);
    setPrefersReducedMotion(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const rawCpuUsage = metrics?.cpu_usage_percent ?? null;
  const rawCpuTemp = metrics?.cpu_temperature_valid
    ? metrics.cpu_temperature_celsius
    : null;
  const rawGpuUsage = metrics?.gpu_usage_valid
    ? metrics.gpu_usage_percent
    : null;
  const rawGpuTemp = metrics?.gpu_temperature_valid
    ? metrics.gpu_temperature_celsius
    : null;
  const rawRamUsage = metrics?.ram_usage_percent ?? null;

  const smoothCpuUsage = useSmoothNumber(rawCpuUsage, { performanceMode });
  const smoothCpuTemp = useSmoothNumber(rawCpuTemp, { performanceMode });
  const smoothGpuUsage = useSmoothNumber(rawGpuUsage, { performanceMode });
  const smoothGpuTemp = useSmoothNumber(rawGpuTemp, { performanceMode });
  const smoothRamUsage = useSmoothNumber(rawRamUsage, { performanceMode });

  const cpuHeat = computeHeatFactor(rawCpuTemp, rawCpuUsage);
  const gpuHeat = computeHeatFactor(rawGpuTemp, rawGpuUsage);
  const overallHeat = useMemo(() => {
    if (rawCpuTemp != null || rawGpuTemp != null) {
      return Math.max(cpuHeat, gpuHeat * 0.95);
    }
    return clamp01((cpuHeat + gpuHeat) * 0.55);
  }, [cpuHeat, gpuHeat, rawCpuTemp, rawGpuTemp]);

  const thermalGlowRgb = useMemo(
    () => computeThermalRgb(overallHeat),
    [overallHeat]
  );

  const cpuTargetSpeedRef = useRef<number>(95);
  const gpuTargetSpeedRef = useRef<number>(95);

  cpuTargetSpeedRef.current = computeFanDegreesPerSecond(
    rawCpuTemp,
    rawCpuUsage
  );
  gpuTargetSpeedRef.current = computeFanDegreesPerSecond(
    rawGpuTemp,
    rawGpuUsage,
    metrics?.gpu_fan_speed_percent ?? null
  );

  const animationsDisabled =
    performanceMode === "low" || prefersReducedMotion;

  useEffect(() => {
    if (animationsDisabled) {
      cpuFanRef.current?.setAttribute("transform", "rotate(0 124 138)");
      gpuFanLeftRef.current?.setAttribute("transform", "rotate(0 272 184)");
      gpuFanRightRef.current?.setAttribute("transform", "rotate(0 366 184)");
      return;
    }

    let rafId: number | null = null;
    let lastTime = performance.now();
    let cpuAngle = 0;
    let gpuAngle = 0;
    let currentCpuSpeed = cpuTargetSpeedRef.current;
    let currentGpuSpeed = gpuTargetSpeedRef.current;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const lerpFactor = 1 - Math.exp(-dt * 4.2);
      currentCpuSpeed +=
        (cpuTargetSpeedRef.current - currentCpuSpeed) * lerpFactor;
      currentGpuSpeed +=
        (gpuTargetSpeedRef.current - currentGpuSpeed) * lerpFactor;

      cpuAngle = (cpuAngle + currentCpuSpeed * dt) % 360;
      gpuAngle = (gpuAngle + currentGpuSpeed * dt) % 360;

      cpuFanRef.current?.setAttribute(
        "transform",
        `rotate(${cpuAngle.toFixed(1)} 124 138)`
      );
      gpuFanLeftRef.current?.setAttribute(
        "transform",
        `rotate(${gpuAngle.toFixed(1)} 272 184)`
      );
      gpuFanRightRef.current?.setAttribute(
        "transform",
        `rotate(${(-gpuAngle).toFixed(1)} 366 184)`
      );

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        lastTime = performance.now();
        if (rafId === null) {
          rafId = window.requestAnimationFrame(tick);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [animationsDisabled]);

  const cpuPowerWatts =
    metrics && metrics.cpu_power_w.length > 0
      ? metrics.cpu_power_w[0].value
      : null;

  const thermalStageLabel =
    rawCpuTemp == null && rawGpuTemp == null
      ? rawCpuUsage == null && rawGpuUsage == null
        ? "Ожидание датчиков"
        : "Режим по нагрузке"
      : overallHeat >= 0.72
        ? "Повышенный нагрев"
        : overallHeat >= 0.42
          ? "Рабочая нагрузка"
          : "Холодный контур";

  return (
    <section
      className="nebula-glass-card xeon-hero-card"
      style={
        {
          "--hero-glow-rgb": thermalGlowRgb,
        } as React.CSSProperties
      }
      aria-label="Живая визуализация охлаждения и загрузки системы"
    >
      <div className="xeon-hero-ambient" aria-hidden="true" />

      <div className="xeon-hero-info">
        <div className="xeon-hero-header">
          <span className="xeon-hero-pill">
            <i />
            {thermalStageLabel}
          </span>
          {metrics?.gpu_name && (
            <span className="xeon-hero-gpu-name">{metrics.gpu_name}</span>
          )}
        </div>

        <h2 className="xeon-hero-title">Контур охлаждения и ядро ПК</h2>
        <p className="xeon-hero-subtitle">
          Скорость кулеров и тепловая подсветка синхронизированы с реальными
          датчиками CPU и GPU.
        </p>

        <div className="xeon-hero-metrics">
          <button
            type="button"
            className="xeon-hero-stat transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 active:scale-95"
            onClick={() => onNavigate("monitoring", "CPU")}
          >
            <span className="xeon-hero-stat-head">
              <Cpu size={15} />
              <span>CPU</span>
            </span>
            <strong className="xeon-hero-stat-val">
              {smoothCpuUsage == null ? "—" : `${smoothCpuUsage.toFixed(1)}%`}
            </strong>
            <span className="xeon-hero-stat-meta">
              <Thermometer size={12} />
              {smoothCpuTemp == null
                ? "Датчик °C недоступен"
                : `${smoothCpuTemp.toFixed(0)} °C`}
              {cpuPowerWatts != null ? ` · ${cpuPowerWatts.toFixed(0)} Вт` : ""}
            </span>
            <span className="xeon-hero-stat-bar">
              <i
                style={{
                  width: `${Math.max(0, Math.min(100, smoothCpuUsage ?? 0))}%`,
                }}
              />
            </span>
          </button>

          <button
            type="button"
            className="xeon-hero-stat transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 active:scale-95"
            onClick={() => onNavigate("monitoring", "GPU")}
          >
            <span className="xeon-hero-stat-head">
              <Monitor size={15} />
              <span>GPU</span>
            </span>
            <strong className="xeon-hero-stat-val">
              {smoothGpuUsage == null ? "—" : `${smoothGpuUsage.toFixed(1)}%`}
            </strong>
            <span className="xeon-hero-stat-meta">
              <Thermometer size={12} />
              {smoothGpuTemp == null
                ? "Датчик °C недоступен"
                : `${smoothGpuTemp.toFixed(0)} °C`}
              {metrics?.gpu_fan_speed_percent != null
                ? ` · Кулер ${metrics.gpu_fan_speed_percent.toFixed(0)}%`
                : ""}
            </span>
            <span className="xeon-hero-stat-bar">
              <i
                style={{
                  width: `${Math.max(0, Math.min(100, smoothGpuUsage ?? 0))}%`,
                }}
              />
            </span>
          </button>

          <button
            type="button"
            className="xeon-hero-stat transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 active:scale-95"
            onClick={() => onNavigate("monitoring", "RAM")}
          >
            <span className="xeon-hero-stat-head">
              <span>RAM</span>
              <ArrowUpRight size={14} />
            </span>
            <strong className="xeon-hero-stat-val">
              {smoothRamUsage == null ? "—" : `${smoothRamUsage.toFixed(0)}%`}
            </strong>
            <span className="xeon-hero-stat-meta">
              {metrics?.ram_total_bytes
                ? `${(metrics.ram_used_bytes / 1024 ** 3).toFixed(1)} / ${(metrics.ram_total_bytes / 1024 ** 3).toFixed(0)} ГБ`
                : "Ожидание данных"}
            </span>
            <span className="xeon-hero-stat-bar">
              <i
                style={{
                  width: `${Math.max(0, Math.min(100, smoothRamUsage ?? 0))}%`,
                }}
              />
            </span>
          </button>
        </div>
      </div>

      <div className="xeon-hero-visual">
        <div className="xeon-hero-rig-aura" aria-hidden="true" />
        <svg
          className="xeon-hero-svg"
          viewBox="0 0 460 272"
          role="img"
          aria-label="Схема системы охлаждения CPU и GPU"
        >
          <defs>
            <linearGradient id="xeonBoardGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.12" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.03" />
            </linearGradient>
            <radialGradient id="xeonFanGlow" cx="50%" cy="50%" r="50%">
              <stop
                offset="0%"
                stopColor={`rgb(${thermalGlowRgb})`}
                stopOpacity="0.34"
              />
              <stop
                offset="100%"
                stopColor={`rgb(${thermalGlowRgb})`}
                stopOpacity="0"
              />
            </radialGradient>
          </defs>

          {/* Силуэт системной платы */}
          <rect
            x="16"
            y="14"
            width="428"
            height="244"
            rx="24"
            fill="url(#xeonBoardGrad)"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="1.5"
          />

          {/* Дорожки и крепёжные узлы платы */}
          <path
            d="M 44 42 H 196 M 44 234 H 192 M 214 40 H 416"
            stroke="currentColor"
            strokeOpacity="0.11"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />
          {[
            [32, 30],
            [428, 30],
            [32, 242],
            [428, 242],
          ].map(([cx, cy]) => (
            <circle
              key={`${cx}-${cy}`}
              cx={cx}
              cy={cy}
              r="3.2"
              fill="currentColor"
              fillOpacity="0.24"
            />
          ))}

          {/* Модули оперативной памяти RAM */}
          {[226, 244, 262, 280].map((xPos, idx) => (
            <g key={xPos}>
              <rect
                x={xPos}
                y="34"
                width="11"
                height="68"
                rx="4"
                fill="currentColor"
                fillOpacity={idx % 2 === 0 ? "0.14" : "0.09"}
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1"
              />
              <rect
                x={xPos + 3.5}
                y="40"
                width="4"
                height="24"
                rx="2"
                fill={`rgb(${thermalGlowRgb})`}
                fillOpacity={0.35 + (smoothRamUsage ?? 20) / 220}
              />
            </g>
          ))}

          {/* Подсистема питания VRM / радиатор */}
          <rect
            x="308"
            y="34"
            width="116"
            height="68"
            rx="14"
            fill="currentColor"
            fillOpacity="0.06"
            stroke="currentColor"
            strokeOpacity="0.15"
            strokeWidth="1.2"
          />
          {[46, 58, 70, 82, 92].map((yPos) => (
            <line
              key={yPos}
              x1="322"
              y1={yPos}
              x2="410"
              y2={yPos}
              stroke="currentColor"
              strokeOpacity="0.16"
              strokeWidth="2"
              strokeLinecap="round"
            />
          ))}

          {/* Башенный кулер CPU */}
          <g>
            <circle cx="124" cy="138" r="72" fill="url(#xeonFanGlow)" />
            <rect
              x="54"
              y="68"
              width="140"
              height="140"
              rx="28"
              fill="currentColor"
              fillOpacity="0.08"
              stroke={`rgba(${thermalGlowRgb}, 0.55)`}
              strokeWidth="1.6"
            />
            <circle
              cx="124"
              cy="138"
              r="55"
              fill="currentColor"
              fillOpacity="0.08"
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="1.4"
            />

            <g ref={cpuFanRef}>
              {CPU_BLADES.map((d, idx) => (
                <path
                  key={`cpu-blade-${idx}`}
                  d={d}
                  fill="currentColor"
                  fillOpacity="0.62"
                  stroke={`rgba(${thermalGlowRgb}, 0.45)`}
                  strokeWidth="0.7"
                />
              ))}
            </g>

            <circle
              cx="124"
              cy="138"
              r="18"
              fill="currentColor"
              fillOpacity="0.18"
              stroke={`rgb(${thermalGlowRgb})`}
              strokeWidth="1.8"
            />
            <text
              x="124"
              y="141.5"
              textAnchor="middle"
              fill="currentColor"
              fontSize="9.5"
              fontWeight="800"
              letterSpacing="0.08em"
            >
              CPU
            </text>
          </g>

          {/* Тепловые трубки и кожух двухвентиляторной GPU */}
          <g>
            <path
              d="M 232 132 C 254 114, 384 114, 404 132"
              fill="none"
              stroke={`rgba(${thermalGlowRgb}, 0.55)`}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M 246 132 C 266 121, 372 121, 390 132"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.24"
              strokeWidth="2"
              strokeLinecap="round"
            />

            <rect
              x="212"
              y="132"
              width="214"
              height="104"
              rx="20"
              fill="currentColor"
              fillOpacity="0.09"
              stroke={`rgba(${thermalGlowRgb}, 0.5)`}
              strokeWidth="1.5"
            />

            {/* Полоса подсветки видеокарты */}
            <rect
              x="236"
              y="130.5"
              width="166"
              height="3.5"
              rx="2"
              fill={`rgb(${thermalGlowRgb})`}
              fillOpacity="0.92"
            />

            {/* Левый вентилятор GPU */}
            <circle cx="272" cy="184" r="40" fill="url(#xeonFanGlow)" />
            <circle
              cx="272"
              cy="184"
              r="36"
              fill="currentColor"
              fillOpacity="0.08"
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="1.3"
            />
            <g ref={gpuFanLeftRef}>
              {GPU_LEFT_BLADES.map((d, idx) => (
                <path
                  key={`gpu-l-${idx}`}
                  d={d}
                  fill="currentColor"
                  fillOpacity="0.62"
                  stroke={`rgba(${thermalGlowRgb}, 0.42)`}
                  strokeWidth="0.65"
                />
              ))}
            </g>
            <circle
              cx="272"
              cy="184"
              r="11.5"
              fill="currentColor"
              fillOpacity="0.2"
              stroke={`rgb(${thermalGlowRgb})`}
              strokeWidth="1.5"
            />

            {/* Правый вентилятор GPU */}
            <circle cx="366" cy="184" r="40" fill="url(#xeonFanGlow)" />
            <circle
              cx="366"
              cy="184"
              r="36"
              fill="currentColor"
              fillOpacity="0.08"
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="1.3"
            />
            <g ref={gpuFanRightRef}>
              {GPU_RIGHT_BLADES.map((d, idx) => (
                <path
                  key={`gpu-r-${idx}`}
                  d={d}
                  fill="currentColor"
                  fillOpacity="0.62"
                  stroke={`rgba(${thermalGlowRgb}, 0.42)`}
                  strokeWidth="0.65"
                />
              ))}
            </g>
            <circle
              cx="366"
              cy="184"
              r="11.5"
              fill="currentColor"
              fillOpacity="0.2"
              stroke={`rgb(${thermalGlowRgb})`}
              strokeWidth="1.5"
            />

            <text
              x="319"
              y="228"
              textAnchor="middle"
              fill="currentColor"
              fillOpacity="0.55"
              fontSize="8.5"
              fontWeight="700"
              letterSpacing="0.14em"
            >
              DUAL-FAN GPU
            </text>
          </g>
        </svg>
      </div>
    </section>
  );
}

export const HardwareHero = memo(HardwareHeroComponent);