"use client";
import { useEffect, useState } from "react";
import { CalendarClock, AlertTriangle, PauseCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");

const riyadhFull = new Intl.DateTimeFormat("ar-u-ca-gregory", {
  timeZone: "Asia/Riyadh",
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
});

function Unit({ value, label, dim }: { value: string; label: string; dim?: boolean }) {
  return (
    <span className="inline-flex flex-col items-center">
      <span
        suppressHydrationWarning
        className={cn(
          "inline-flex h-7 w-9 items-center justify-center rounded-md text-sm font-extrabold tabular-nums",
          dim ? "bg-primary/5 text-primary/60" : "bg-primary/10 text-primary",
        )}
      >
        {value}
      </span>
      <span className="mt-0.5 text-[9px] text-muted-foreground">{label}</span>
    </span>
  );
}

/** A prominent, fixed-size countdown to a scheduled send: labelled day/hour/minute/
 *  second boxes (seconds dimmed), the exact Riyadh time beneath, and an optional
 *  "message N of M" line. The row keeps a fixed height so the card never jumps.
 *  States: paused (grey, no counter), overdue (red + reason), else the live counter. */
export function CountdownBlock({
  dueAt,
  seqLabel,
  paused,
  overdueReason,
  className,
}: {
  dueAt: Date | string;
  seqLabel?: string | null;
  paused?: boolean;
  overdueReason?: string | null;
  className?: string;
}) {
  const target = typeof dueAt === "string" ? new Date(dueAt).getTime() : dueAt.getTime();
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const exact = riyadhFull.format(new Date(target));
  const diff = Math.round((target - now) / 1000);
  const overdue = diff <= 0;
  const abs = Math.abs(diff);
  const d = Math.floor(abs / 86400);
  const h = Math.floor((abs % 86400) / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;

  return (
    <div className={cn("rounded-xl border border-border/60 bg-muted/20 px-3 py-2", className)} dir="rtl">
      {seqLabel ? <div className="mb-1 text-[11px] font-semibold text-foreground">{seqLabel}</div> : null}
      <div className="flex min-h-[2.6rem] items-center gap-2 flex-wrap">
        {paused ? (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[11px] font-semibold text-muted-foreground">
            <PauseCircle className="size-3.5" />موقوفة — بلا عدّاد
          </span>
        ) : overdue ? (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-destructive/12 px-2 py-1 text-[11px] font-semibold text-destructive">
            <AlertTriangle className="size-3.5" />متأخرة{overdueReason ? ` · ${overdueReason}` : ""}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5" dir="ltr">
            <Unit value={pad(s)} label="ثانية" dim />
            <Unit value={pad(m)} label="دقيقة" />
            <Unit value={pad(h)} label="ساعة" />
            <Unit value={String(d)} label="يوم" />
            <CalendarClock className="size-4 text-primary/60 ms-1 self-start mt-1" />
          </span>
        )}
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">{exact}</div>
    </div>
  );
}
