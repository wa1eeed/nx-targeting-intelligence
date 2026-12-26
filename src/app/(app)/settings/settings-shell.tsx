"use client";

import { Children, isValidElement, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type ShellSection = { id: string; label: string; icon: React.ReactNode };

/** NX Admin Hub-style settings shell: a horizontal pill nav that shows one section's
 *  panel at a time (master-detail), instead of one long scroll. Inactive panels stay
 *  mounted (hidden) so unsaved form edits survive switching tabs. */
export function SettingsShell({
  sections,
  initialId,
  children,
}: {
  sections: ShellSection[];
  initialId?: string;
  children: React.ReactNode;
}) {
  const [active, setActive] = useState(initialId ?? sections[0]?.id);

  // Honour a #hash on load so deep links to a section still work.
  useEffect(() => {
    const apply = () => {
      const h = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      if (h && sections.some((s) => s.id === h)) setActive(h);
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (id: string) => {
    // Owner 2026-12-26: switching settings tabs must preserve scroll
    // position (state preservation) — never jump to page top.
    setActive(id);
    history.replaceState(null, "", `#${id}`);
  };

  const panels = Children.toArray(children).filter(isValidElement) as React.ReactElement<{ id?: string }>[];

  return (
    <div>
      <nav
        aria-label="أقسام الإعدادات"
        className="sticky top-[4.5rem] z-20 mb-5 rounded-2xl border bg-card/90 p-1.5 shadow-sm backdrop-blur-md sheen"
      >
        <div role="tablist" aria-label="أقسام الإعدادات" className="flex gap-1 overflow-x-auto no-scrollbar">
          {sections.map((s) => {
            const on = active === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={on}
                aria-current={on ? "page" : undefined}
                onClick={() => go(s.id)}
                className={cn(
                  "shrink-0 inline-flex min-h-11 cursor-pointer touch-manipulation items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors duration-150 [&_svg]:size-4",
                  on
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                <span className={cn("transition-colors", !on && "text-primary/70")}>{s.icon}</span>
                {s.label}
              </button>
            );
          })}
        </div>
      </nav>

      {panels.map((child) => (
        <div key={child.props.id} hidden={child.props.id !== active} className="animate-in">
          {child}
        </div>
      ))}
    </div>
  );
}
