"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Lightweight client tabs: server-rendered panels passed as content. */
export function TabsLite({
  tabs,
  initial,
}: {
  tabs: { key: string; label: string; count?: number; content: React.ReactNode }[];
  initial?: string;
}) {
  const [active, setActive] = useState(initial ?? tabs[0]?.key);
  return (
    <div>
      <div className="flex gap-1 border-b border-border mb-4 overflow-x-auto no-scrollbar">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActive(t.key)}
            className={cn(
              "shrink-0 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
              active === t.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {typeof t.count === "number" ? <span className="mr-1.5 text-xs tabular-nums opacity-70">({t.count})</span> : null}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.key} className={active === t.key ? "" : "hidden"}>
          {t.content}
        </div>
      ))}
    </div>
  );
}
