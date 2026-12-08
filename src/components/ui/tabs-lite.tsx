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
  return (
    <div>
      <div className="inline-flex items-center gap-1 rounded-xl bg-muted/60 p-1 mb-4 max-w-full overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const on = active === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActive(t.key)}
              className={cn(
                "shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all",
                on
                  ? "bg-background text-foreground shadow-sm ring-1 ring-border"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.icon ? <span className={cn("transition-colors", on && "text-primary")}>{t.icon}</span> : null}
              {t.label}
              {typeof t.count === "number" ? (
                <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", on ? "bg-primary/15 text-primary" : "bg-muted-foreground/15")}>
                  {t.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div key={t.key} className={active === t.key ? "" : "hidden"}>
          {t.content}
        </div>
      ))}
    </div>
  );
}
