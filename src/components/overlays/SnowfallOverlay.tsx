import { memo, useEffect, useRef, useState } from "react";
import type { PerformanceMode } from "../../App";

type SnowfallOverlayProps = {
  enabled: boolean;
  performanceMode: PerformanceMode;
};

type Snowflake = {
  x: number;
  y: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  angle: number;
  rotSpeed: number;
  alpha: number;
  spriteIndex: number;
  scale: number;
};

const FLAKE_COUNTS: Record<Exclude<PerformanceMode, "low">, number> = {
  ultra: 42,
  high: 28,
  balanced: 16,
};

function readIsLightTheme(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.theme === "light";
}

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Генерирует кэшированный спрайт детализированной 6-лучевой снежинки-кристалла
 * с мягким свечением. Свечение запекается в спрайт один раз, поэтому кадры рисуются быстро.
 */
function createCachedCrystalSprite(
  isLight: boolean,
  variant: "classic" | "detailed"
): HTMLCanvasElement {
  const spriteSize = 64;
  const canvas = document.createElement("canvas");
  canvas.width = spriteSize;
  canvas.height = spriteSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const center = spriteSize / 2;
  const radius = spriteSize * 0.34;
  const strokeColor = isLight ? "#0f172a" : "#f8fafc";
  const glowColor = isLight
    ? "rgba(2, 132, 199, 0.28)"
    : "rgba(186, 230, 253, 0.65)";

  ctx.translate(center, center);

  // Мягкое ореольное свечение под кристаллом
  const aura = ctx.createRadialGradient(0, 0, 1, 0, 0, spriteSize * 0.48);
  aura.addColorStop(0, isLight ? "rgba(56, 189, 248, 0.18)" : "rgba(224, 242, 254, 0.34)");
  aura.addColorStop(0.55, isLight ? "rgba(56, 189, 248, 0.06)" : "rgba(56, 189, 248, 0.10)");
  aura.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, spriteSize * 0.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 4;

  const cos60 = 0.5;
  const sin60 = Math.sqrt(3) / 2;

  for (let i = 0; i < 6; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Главный луч
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Первая пара боковых веточек под углом 60°
    const b1 = radius * 0.48;
    const l1 = radius * 0.34;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, -b1);
    ctx.lineTo(-l1 * sin60, -b1 - l1 * cos60);
    ctx.moveTo(0, -b1);
    ctx.lineTo(l1 * sin60, -b1 - l1 * cos60);
    ctx.stroke();

    // Вторая пара боковых веточек под углом 60°
    const b2 = radius * 0.76;
    const l2 = radius * 0.22;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, -b2);
    ctx.lineTo(-l2 * sin60, -b2 - l2 * cos60);
    ctx.moveTo(0, -b2);
    ctx.lineTo(l2 * sin60, -b2 - l2 * cos60);
    ctx.stroke();

    if (variant === "detailed") {
      // Внутренняя кристаллическая грань-шестиугольник
      const innerR = radius * 0.24;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -innerR);
      ctx.lineTo(innerR * sin60, -innerR * cos60);
      ctx.stroke();

      // Маленький ромб-наконечник на конце луча
      const tipY = -radius;
      ctx.beginPath();
      ctx.arc(0, tipY, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Центральное ядро кристалла
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.11, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function createFlake(width: number, height: number, scatterY: boolean): Snowflake {
  const depth = 0.35 + Math.random() * 0.65;
  const scale = 0.28 + depth * 0.44;

  return {
    x: Math.random() * Math.max(1, width),
    y: scatterY ? Math.random() * Math.max(1, height) : -50 - Math.random() * 40,
    speedY: 18 + depth * 30,
    driftX: (Math.random() - 0.5) * 9,
    swayAmp: 10 + depth * 18,
    swayFreq: 0.35 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.55,
    alpha: 0.38 + depth * 0.52,
    spriteIndex: Math.random() > 0.45 ? 1 : 0,
    scale,
  };
}

function SnowfallOverlayComponent({
  enabled,
  performanceMode,
}: SnowfallOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isLightTheme, setIsLightTheme] = useState<boolean>(readIsLightTheme);
  const [prefersReducedMotion, setPrefersReducedMotion] =
    useState<boolean>(readReducedMotion);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const updateTheme = () => setIsLightTheme(root.dataset.theme === "light");
    updateTheme();

    const observer = new MutationObserver(updateTheme);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => observer.disconnect();
  }, []);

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

  const active = enabled && performanceMode !== "low" && !prefersReducedMotion;

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    const sprites = [
      createCachedCrystalSprite(isLightTheme, "classic"),
      createCachedCrystalSprite(isLightTheme, "detailed"),
    ];

    const targetCount =
      FLAKE_COUNTS[performanceMode as Exclude<PerformanceMode, "low">] ?? 28;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const flakes: Snowflake[] = Array.from({ length: targetCount }, () =>
      createFlake(width, height, true)
    );

    let rafId: number | null = null;
    let lastTime = performance.now();
    let elapsed = 0;

    const drawFrame = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      context.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const flake = flakes[i];
        flake.y += flake.speedY * dt;
        flake.x += flake.driftX * dt;
        flake.angle += flake.rotSpeed * dt;

        const drawX =
          flake.x +
          Math.sin(elapsed * flake.swayFreq + flake.phase) * flake.swayAmp;

        if (flake.y > height + 50) {
          flakes[i] = createFlake(width, height, false);
          continue;
        }

        if (flake.x < -50) {
          flake.x = width + 40;
        } else if (flake.x > width + 50) {
          flake.x = -40;
        }

        const sprite = sprites[flake.spriteIndex];
        const sw = sprite.width * flake.scale;
        const sh = sprite.height * flake.scale;

        context.save();
        context.globalAlpha = flake.alpha;
        context.translate(drawX, flake.y);
        context.rotate(flake.angle);
        context.drawImage(sprite, -sw / 2, -sh / 2, sw, sh);
        context.restore();
      }

      rafId = window.requestAnimationFrame(drawFrame);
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
          rafId = window.requestAnimationFrame(drawFrame);
        }
      }
    };

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", handleVisibility);

    if (!document.hidden) {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [active, isLightTheme, performanceMode]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="xeon-snowfall-canvas"
      aria-hidden="true"
    />
  );
}

export const SnowfallOverlay = memo(SnowfallOverlayComponent);