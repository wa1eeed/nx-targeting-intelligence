"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Modern segmented tabs: a pill track with a sliding active segment. Panels are
 *  server-rendered and passed as content. */
export function TabsLite({
  tabs,
  initial,
}: {
  tabs: { key: string; label: string; count?: number; icon?: React.ReactNode; content: React.ReactNode }[];
  initial?: string;
}) {
  const [active, setActive] = useState(initial ?? tabs[0]?.key);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const idx = tabs.findIndex((t) => t.key === active);
    const dir = e.key === "ArrowLeft" ? 1 : -1; // RTL: left = next
    const next = tabs[(idx + dir + tabs.length) % tabs.length];
    if (next) setActive(next.key);
  };
  return (
    <div>
      <div role="tablist" aria-label="تبويبات" onKeyDown={onKeyDown} className="inline-flex items-center gap-1 rounded-[10px] border border-border bg-muted/70 p-1 mb-4 max-w-full overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const on = active === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={on}
              aria-controls={`panel-${t.key}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(t.key)}
              className={cn(
                "shrink-0 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition-all",
                on
                  ? "bg-card text-primary shadow-xs ring-1 ring-border"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.icon ? <span className={cn("transition-colors", on && "text-primary")}>{t.icon}</span> : null}
              {t.label}
              {typeof t.count === "number" ? (
                <span
                  aria-label={`${t.count} داخل ${t.label}`}
                  className={cn(
                    "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums",
                    t.count === 0
                      ? "bg-muted-foreground/10 text-muted-foreground/60"
                      : on ? "bg-primary/15 text-primary" : "bg-muted-foreground/15",
                  )}
                >
                  {t.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {tabs.filter((t) => t.key === active).map((t) => (
        <div key={t.key} role="tabpanel" id={`panel-${t.key}`} aria-labelledby={`tab-${t.key}`}>
          {t.content}
        </div>
      ))}
    </div>
  );
}
