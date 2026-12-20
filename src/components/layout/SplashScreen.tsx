import { useEffect, useState } from "react";
import { Cpu, ShieldCheck } from "lucide-react";
import type { PerformanceMode } from "../../App";

type Props = {
  mode: PerformanceMode;
  onComplete: () => void;
};

const splashTimings: Record<PerformanceMode, { visibleMs: number; exitMs: number }> = {
  ultra: { visibleMs: 1250, exitMs: 180 },
  high: { visibleMs: 950, exitMs: 150 },
  balanced: { visibleMs: 650, exitMs: 100 },
  low: { visibleMs: 400, exitMs: 0 },
};

export function SplashScreen({ mode, onComplete }: Props) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setLeaving(false);
    const timing = splashTimings[mode];
    const fadeTimer = window.setTimeout(() => setLeaving(true), timing.visibleMs);
    const closeTimer = window.setTimeout(onComplete, timing.visibleMs + timing.exitMs);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(closeTimer);
    };
  }, [mode, onComplete]);

  return (
    <div
      className={`v3-startup-splash ${leaving ? "is-leaving" : ""}`}
      data-mode={mode}
      role="status"
      aria-label="XEON HUB запускается"
    >
      <div className="v3-startup-grid" />
      <div className="v3-startup-content">
        <div className="v3-startup-mark"><Cpu size={31} strokeWidth={1.6} /><span>X</span></div>
        <strong>XEON HUB</strong>
        <small>LOCAL SYSTEM CONTROL</small>
        <div className="v3-startup-progress"><i /></div>
        <div className="v3-startup-status"><ShieldCheck size={12} /> ЗАПУСК ЛОКАЛЬНОГО ЯДРА</div>
      </div>
    </div>
  );
}
