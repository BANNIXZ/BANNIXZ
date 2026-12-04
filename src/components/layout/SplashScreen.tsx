import { useEffect, useState } from "react";
import { Cpu } from "lucide-react";
import type { PerformanceMode } from "../../App";

type Props = {
  mode: PerformanceMode;
  onComplete: () => void;
};

const splashTimings: Record<
  PerformanceMode,
  { visibleMs: number; exitMs: number }
> = {
  ultra: { visibleMs: 2600, exitMs: 360 },
  high: { visibleMs: 2100, exitMs: 320 },
  balanced: { visibleMs: 1200, exitMs: 180 },
  low: { visibleMs: 900, exitMs: 0 },
};

export function SplashScreen({ mode, onComplete }: Props) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setLeaving(false);

    const timing = splashTimings[mode];
    const fadeTimer = window.setTimeout(
      () => setLeaving(true),
      timing.visibleMs
    );
    const closeTimer = window.setTimeout(
      onComplete,
      timing.visibleMs + timing.exitMs
    );

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(closeTimer);
    };
  }, [mode, onComplete]);

  return (
    <div
      className={`startup-splash startup-splash-${mode} ${leaving ? "startup-splash-leaving" : ""}`}
      aria-label="XEON HUB запускается"
      role="status"
    >
      <div className="startup-splash-content">
        <div className="startup-splash-mark">
          <Cpu size={34} strokeWidth={1.6} />
        </div>
        <div className="startup-splash-title">XEON HUB</div>
        <div className="startup-splash-caption">SYSTEM CONTROL</div>
        <div className="startup-splash-progress" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
