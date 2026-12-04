import { useEffect, useState } from "react";
import { Cpu } from "lucide-react";
import type { PerformanceMode } from "../../App";
type Props = { mode: PerformanceMode; onComplete: () => void };
export function SplashScreen({ mode, onComplete }: Props) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (mode === "low") { onComplete(); return; }
    const duration = mode === "ultra" ? 2600 : mode === "high" ? 2100 : 900;
    const fadeTimer = window.setTimeout(() => setLeaving(true), duration);
    const closeTimer = window.setTimeout(onComplete, duration + (mode === "balanced" ? 120 : 650));
    return () => { window.clearTimeout(fadeTimer); window.clearTimeout(closeTimer); };
  }, [mode, onComplete]);
  return <div className={`startup-splash startup-splash-${mode} ${leaving ? "startup-splash-leaving" : ""}`} aria-label="XEON HUB запускается"><div className="startup-splash-content"><div className="startup-splash-mark"><Cpu size={34} strokeWidth={1.6} /></div><div className="startup-splash-title">XEON HUB</div><div className="startup-splash-caption">SYSTEM CONTROL</div><div className="startup-splash-progress"><span /></div></div></div>;
}
