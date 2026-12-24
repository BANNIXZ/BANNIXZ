import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { PerformanceMode } from "../../App";

type Props = {
  mode: PerformanceMode;
  onComplete: () => void;
};

const splashTimings: Record<PerformanceMode, { visibleMs: number; exitMs: number }> = {
  ultra: { visibleMs: 1350, exitMs: 320 },
  high: { visibleMs: 1100, exitMs: 280 },
  balanced: { visibleMs: 780, exitMs: 200 },
  low: { visibleMs: 420, exitMs: 0 },
};

const WORD = "BANNIXZ".split("");

export function SplashScreen({ mode, onComplete }: Props) {
  const [leaving, setLeaving] = useState(false);
  const timing = splashTimings[mode];

  useEffect(() => {
    setLeaving(false);
    const fadeTimer = window.setTimeout(() => setLeaving(true), timing.visibleMs);
    const closeTimer = window.setTimeout(onComplete, timing.visibleMs + timing.exitMs);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(closeTimer);
    };
  }, [timing.visibleMs, timing.exitMs, onComplete]);

  return (
    <div
      className={`bxz-splash ${leaving ? "is-leaving" : ""}`}
      data-mode={mode}
      role="status"
      aria-label="BANNIXZ HUB запускается"
      style={{ "--bxz-splash-ms": `${timing.visibleMs}ms` } as React.CSSProperties}
    >
      <div className="bxz-splash-grid" aria-hidden="true" />
      <div className="bxz-splash-orb" aria-hidden="true" />

      <div className="bxz-splash-core">
        <div className="bxz-splash-logo-wrap">
          {mode !== "low" && <span className="bxz-splash-ring" aria-hidden="true" />}
          <div className="bxz-splash-squircle">
            <svg
              width="36"
              height="36"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M10 7.5H18C20.4853 7.5 22.5 9.51472 22.5 12C22.5 13.5684 21.6963 14.9491 20.478 15.75C21.9961 16.5492 23 18.1566 23 20C23 22.4853 20.9853 24.5 18.5 24.5H10V7.5ZM13.5 10.5V14.5H17.5C18.8807 14.5 20 13.3807 20 12C20 10.6193 18.8807 10.5 17.5 10.5H13.5ZM13.5 17.5V21.5H18C19.3807 21.5 20.5 20.3807 20.5 19C20.5 17.6193 19.3807 17.5 18 17.5H13.5Z"
                fill="currentColor"
              />
            </svg>
          </div>
        </div>

        <div className="bxz-splash-wordmark" aria-label="BANNIXZ HUB">
          {WORD.map((char, idx) => (
            <span
              key={`${char}-${idx}`}
              className="bxz-splash-letter"
              style={{ animationDelay: `${0.08 + idx * 0.045}s` }}
            >
              {char}
            </span>
          ))}
          <span className="bxz-splash-hub">HUB</span>
        </div>

        <div className="bxz-splash-bar" aria-hidden="true">
          <i />
        </div>

        <div className="bxz-splash-status">
          <ShieldCheck size={12} /> ЗАПУСК СИСТЕМЫ
        </div>
      </div>
    </div>
  );
}