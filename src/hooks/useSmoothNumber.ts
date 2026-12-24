import { useEffect, useRef, useState } from "react";
import type { PerformanceMode } from "../App";

export type UseSmoothNumberOptions = {
  performanceMode?: PerformanceMode;
  durationMs?: number;
  disabled?: boolean;
};

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Плавная временна́я интерполяция числовых значений (проценты, температуры, скорости).
 * - При переходе из `null` к первому валидному значению фиксируется мгновенно (без разгона с 0).
 * - При переходе в `null` сбрасывается мгновенно, сохраняя честный статус недоступности датчика.
 * - На профиле `low` или при `prefers-reduced-motion: reduce` работает без анимации.
 */
export function useSmoothNumber(
  target: number | null | undefined,
  options: UseSmoothNumberOptions = {}
): number | null {
  const {
    performanceMode = "high",
    durationMs = 420,
    disabled = false,
  } = options;

  const normalizedTarget =
    target != null && Number.isFinite(target) ? target : null;

  const [displayValue, setDisplayValue] = useState<number | null>(
    normalizedTarget
  );
  const currentRef = useRef<number | null>(normalizedTarget);
  const frameRef = useRef<number | null>(null);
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

  const instant =
    disabled || performanceMode === "low" || prefersReducedMotion;

  useEffect(() => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    if (normalizedTarget === null) {
      currentRef.current = null;
      setDisplayValue((prev) => (prev === null ? prev : null));
      return;
    }

    if (instant || currentRef.current === null) {
      currentRef.current = normalizedTarget;
      setDisplayValue((prev) =>
        prev !== null && Object.is(prev, normalizedTarget)
          ? prev
          : normalizedTarget
      );
      return;
    }

    const startVal = currentRef.current;
    if (Math.abs(normalizedTarget - startVal) < 0.0005) {
      currentRef.current = normalizedTarget;
      setDisplayValue(normalizedTarget);
      return;
    }

    let lastTimestamp = performance.now();
    const timeConstant = Math.max(60, durationMs / 3);
    const snapEpsilon = Math.max(0.002, Math.abs(normalizedTarget) * 0.00025);

    const step = (now: number) => {
      const dt = Math.min(64, Math.max(1, now - lastTimestamp));
      lastTimestamp = now;

      const current = currentRef.current ?? normalizedTarget;
      const diff = normalizedTarget - current;

      if (Math.abs(diff) <= snapEpsilon) {
        currentRef.current = normalizedTarget;
        setDisplayValue(normalizedTarget);
        frameRef.current = null;
        return;
      }

      const factor = 1 - Math.exp(-dt / timeConstant);
      const next = current + diff * factor;

      currentRef.current = next;
      setDisplayValue(next);
      frameRef.current = window.requestAnimationFrame(step);
    };

    frameRef.current = window.requestAnimationFrame(step);

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [durationMs, instant, normalizedTarget]);

  return displayValue;
}