"use client";
import { useEffect, useState } from "react";
import { Timer, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** Live countdown to a due time (for scheduled journey sends). Ticks each second. */
export function Countdown({ dueAt, className }: { dueAt: Date | string; className?: string }) {
  const target = typeof dueAt === "string" ? new Date(dueAt).getTime() : dueAt.getTime();
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const diff = Math.round((target - now) / 1000); // seconds
  const overdue = diff <= 0;
  const abs = Math.abs(diff);
  const d = Math.floor(abs / 86400);
  const h = Math.floor((abs % 86400) / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  const parts =
    d > 0 ? `${d}ي ${h}س` : h > 0 ? `${h}س ${m}د` : m > 0 ? `${m}د ${String(s).padStart(2, "0")}ث` : `${s}ث`;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ring-inset",
        overdue
          ? "bg-amber-500/12 text-amber-600 dark:text-amber-400 ring-amber-500/20"
          : "bg-primary/10 text-primary ring-primary/15",
        className,
      )}
      dir="ltr"
      title={new Date(target).toISOString()}
    >
      {overdue ? <AlertCircle className="size-3" /> : <Timer className="size-3" />}
      {overdue ? <span dir="rtl">مستحقّة الآن</span> : <><span dir="rtl">خلال</span> {parts}</>}
    </span>
  );
}
