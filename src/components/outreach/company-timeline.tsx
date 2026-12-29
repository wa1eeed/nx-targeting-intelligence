"use client";
import { useMemo, useState } from "react";
import {
  Mail, CornerUpLeft, Phone, MessageCircle, Target, RefreshCw, StickyNote,
  Sparkles, CalendarClock, ListTodo, Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Unified company timeline with type filters + counts. Items are merged
 *  server-side (activities, emails, call logs, WhatsApp messages, channel
 *  tasks, bookings) — one line, newest first. */

export type TimelineItem = {
  id: string; kind: string; summary: string; detail?: string | null; at: string;
};

const KINDS: { key: string; label: string; icon: any }[] = [
  { key: "all", label: "الكل", icon: Activity },
  { key: "email", label: "رسائل صادرة", icon: Mail },
  { key: "reply", label: "ردود واردة", icon: CornerUpLeft },
  { key: "call", label: "مكالمات", icon: Phone },
  { key: "whatsapp", label: "واتساب", icon: MessageCircle },
  { key: "task", label: "مهام قنوات", icon: ListTodo },
  { key: "booking", label: "حجوزات", icon: CalendarClock },
  { key: "status_change", label: "تغيّر مرحلة", icon: RefreshCw },
  { key: "other", label: "أحداث أخرى", icon: Sparkles },
];
const ICON: Record<string, any> = Object.fromEntries(KINDS.map((k) => [k.key, k.icon]));
ICON.note = StickyNote; ICON.created = Sparkles; ICON.update = RefreshCw; ICON.followup = Target;

function fmt(iso: string): string {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh", day: "numeric", month: "long", hour: "numeric", minute: "2-digit",
  }).format(new Date(iso));
}

export function CompanyTimeline({ items }: { items: TimelineItem[] }) {
  const [kind, setKind] = useState("all");
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: items.length };
    for (const i of items) {
      const k = KINDS.some((x) => x.key === i.kind) ? i.kind : "other";
      c[k] = (c[k] ?? 0) + 1;
    }
    return c;
  }, [items]);
  const shown = items.filter((i) => kind === "all" || (KINDS.some((x) => x.key === i.kind) ? i.kind : "other") === kind);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="تصفية الخط الزمني حسب النوع">
        {KINDS.map((k) => {
          const n = counts[k.key] ?? 0;
          if (k.key !== "all" && n === 0) return null;
          const on = kind === k.key;
          return (
            <button key={k.key} type="button" aria-pressed={on} onClick={() => setKind(k.key)}
              className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                on ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary")}>
              <k.icon className="size-4" aria-hidden />{k.label}
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", on ? "bg-white/20" : "bg-muted")}>{n}</span>
            </button>
          );
        })}
      </div>
      {shown.length ? (
        <ol className="relative space-y-1 border-s-2 border-border/70 ps-5">
          {shown.map((i) => {
            const Icon = ICON[i.kind] ?? Activity;
            return (
              <li key={i.id} className="relative py-1.5">
                <span className="absolute -start-[2.05rem] top-1.5 flex size-7 items-center justify-center rounded-full border border-border bg-card text-primary">
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <p className="text-sm leading-relaxed" dir="auto">{i.summary}</p>
                {i.detail ? <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground" dir="auto">{i.detail}</p> : null}
                <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{fmt(i.at)} (الرياض)</p>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="rounded-xl bg-muted/40 px-4 py-3 text-sm leading-relaxed" role="status">
          ما فيه أحداث من هذا النوع مع الشركة للحين. أول حدث بيظهر هنا بتاريخه.
        </p>
      )}
    </div>
  );
}
