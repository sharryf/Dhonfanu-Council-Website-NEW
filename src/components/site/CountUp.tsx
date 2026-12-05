"use client";

import { useEffect, useRef } from "react";

/**
 * Shows a number that counts up from 0 the first time it scrolls into view.
 * The final value is rendered on the server, so it reads correctly without JavaScript,
 * and visitors who prefer reduced motion only ever see the final value.
 * Values that are not plain numbers ("2011" as a year, "12/24") are shown as typed.
 */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const match = value.match(/^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/);
    if (!el || !match) return;
    const target = Number(value.replace(/,/g, ""));
    const decimals = match[2]?.length ?? 0;
    const grouped = match[1].includes(",");
    // A bare four-digit year counting up from 0 reads oddly, so leave it.
    if (!decimals && !grouped && target >= 1800 && target <= 2100) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const format = (n: number) =>
      grouped ? n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : n.toFixed(decimals);

    let frame = 0;
    el.textContent = format(0);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / 1200);
          el.textContent = format(target * (1 - (1 - p) ** 3));
          if (p < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = value;
    };
  }, [value]);

  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}
