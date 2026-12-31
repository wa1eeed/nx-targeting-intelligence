"use client";
import { useEffect, useState } from "react";
import { splitCountdown, countdownLabel, generationCountdownLabel } from "@/lib/countdown";

/** Elegant segmented countdown (owner 2026-12-31): أيام/ساعات/دقائق/ثواني,
 *  tabular numerals, fixed-size segments so ticking never shifts layout,
 *  RTL-correct (time flows right-to-left with the page), dark/light via
 *  theme tokens, animation only under motion-safe (reduced-motion safe). */
export function CountdownTimer({
  target,
  label = "سيتم إرسالها خلال",
  size = "md",
  estimated = false,
  kind = "send",
}: {
  target: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  estimated?: boolean;
  kind?: "send" | "generation";
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const parts = splitCountdown(target, now);
  const segments = [
    { value: parts.days, unit: "يوم" },
    { value: parts.hours, unit: "ساعة" },
    { value: parts.minutes, unit: "دقيقة" },
    { value: parts.seconds, unit: "ثانية" },
  ];
  const box = size === "lg" ? "min-w-16 px-3 py-2" : size === "sm" ? "min-w-11 px-1.5 py-1" : "min-w-14 px-2 py-1.5";
  const num = size === "lg" ? "text-3xl" : size === "sm" ? "text-base" : "text-2xl";
  return (
    <div role="timer" aria-label={kind === "generation" ? generationCountdownLabel(parts) : countdownLabel(parts)} className="flex flex-wrap items-center gap-2">
      <span className={`${size === "sm" ? "text-xs" : "text-sm"} font-bold text-muted-foreground`}>
        {parts.done ? (kind === "generation" ? "حان موعد توليد المحتوى" : "حان موعدها") : label}
        {estimated && !parts.done ? <span className="font-semibold"> (موعد تقديري)</span> : null}
      </span>
      {!parts.done ? (
        <span dir="rtl" className="inline-flex items-stretch gap-1.5">
          {segments.map((seg) => (
            <span
              key={seg.unit}
              className={`${box} flex flex-col items-center justify-center rounded-[10px] border border-primary/25 bg-primary/[0.06] motion-safe:transition-colors`}
            >
              <span className={`${num} font-extrabold leading-none tabular-nums text-foreground`}>
                {String(seg.value).padStart(2, "0")}
              </span>
              <span className="mt-1 text-[11px] font-bold leading-none text-muted-foreground">{seg.unit}</span>
            </span>
          ))}
        </span>
      ) : null}
    </div>
  );
}
