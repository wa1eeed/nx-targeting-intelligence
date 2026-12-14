"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type SettingsSection = { id: string; label: string };

/** A sticky section index with scrollspy. Desktop shows a vertical rail; on mobile it
 *  becomes a horizontal, scrollable chip bar pinned under the top bar. */
export function SettingsNav({ sections }: { sections: SettingsSection[] }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [sections]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActive(id);
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <nav
      aria-label="أقسام الإعدادات"
      className="lg:sticky lg:top-4 flex gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
    >
      {sections.map((s) => {
        const on = active === s.id;
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            onClick={go(s.id)}
            aria-current={on ? "true" : undefined}
            className={cn(
              "relative shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition-all whitespace-nowrap",
              on
                ? "bg-primary/10 text-primary lg:shadow-xs"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            {on ? <span className="absolute inset-y-1.5 right-0 hidden w-1 rounded-full grad-bg lg:block" /> : null}
            <span className="lg:pr-2">{s.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
