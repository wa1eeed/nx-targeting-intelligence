"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Inbox, FileEdit, Clock, Send, AlertTriangle, ArrowLeft, Check, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NotifGroup } from "@/lib/services/notifications";

const ICONS = { inbox: Inbox, draft: FileEdit, clock: Clock, send: Send, alert: AlertTriangle } as const;
const TONE: Record<string, { text: string; bg: string }> = {
  emerald: { text: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/12" },
  primary: { text: "text-primary", bg: "bg-primary/12" },
  amber: { text: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/12" },
  sky: { text: "text-sky-600 dark:text-sky-400", bg: "bg-sky-500/12" },
  destructive: { text: "text-destructive", bg: "bg-destructive/10" },
};

export function NotificationBell({ groups, total }: { groups: NotifGroup[]; total: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="الإشعارات"
        aria-expanded={open}
        className="relative inline-flex size-11 items-center justify-center rounded-xl border border-border/70 bg-card text-muted-foreground transition-colors hover:text-foreground hover:border-primary/40"
      >
        <Bell className="size-[18px]" />
        {total > 0 ? (
          <span className="absolute -top-1 -end-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground tabular-nums ring-2 ring-background">
            {total > 99 ? "99+" : total}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute end-0 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-border bg-card shadow-pop z-50 animate-in">
          <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
            <span className="text-sm font-bold">الإشعارات</span>
            {total > 0 ? <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">{total} بانتظارك</span> : null}
          </div>

          <div className="max-h-[70vh] overflow-y-auto">
            {groups.length ? (
              groups.map((g) => {
                const Icon = ICONS[g.icon];
                const tone = TONE[g.tone] ?? TONE.primary;
                return (
                  <div key={g.key} className="border-b border-border/60 last:border-0">
                    <Link
                      href={g.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-accent/50 transition-colors"
                    >
                      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", tone.bg, tone.text)}>
                        <Icon className="size-4" />
                      </span>
                      <span className="flex-1 min-w-0 text-sm font-semibold">{g.label}</span>
                      <span className={cn("rounded-full px-1.5 text-[11px] font-bold tabular-nums", tone.bg, tone.text)}>{g.count}</span>
                      <ChevronLeft className="size-4 text-muted-foreground" />
                    </Link>
                    {g.items.length ? (
                      <ul className="pb-1.5">
                        {g.items.map((it, i) => (
                          <li key={i}>
                            <Link
                              href={it.href}
                              onClick={() => setOpen(false)}
                              className="flex items-start gap-2 ps-14 pe-4 py-1.5 hover:bg-accent/40 transition-colors"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[12px] font-medium">{it.title}</div>
                                {it.subtitle ? <div className="truncate text-[11px] text-muted-foreground">{it.subtitle}</div> : null}
                              </div>
                              {it.ago ? <span className="shrink-0 text-[10px] text-muted-foreground">{it.ago}</span> : null}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <Check className="size-5" />
                </span>
                <div className="text-sm font-semibold">كل شيء على ما يرام</div>
                <div className="text-[11px] text-muted-foreground">لا مسودات معلّقة ولا متابعات مستحقّة ولا تنبيهات.</div>
              </div>
            )}
          </div>

          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1.5 border-t border-border/70 px-4 py-2.5 text-[12px] font-medium text-primary hover:bg-accent/50 transition-colors"
          >
            مركز القيادة<ArrowLeft className="size-3.5" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
