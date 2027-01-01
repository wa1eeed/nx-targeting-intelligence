"use client";

import { Children, isValidElement, useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { resolvePanelId } from "./panel-id";

export type ShellSection = {
  id: string; label: string; group: string; icon: React.ReactNode;
  /** Guided completeness (SaaS phase 1): مكتمل / ناقص / اختياري. */
  status?: { state: "complete" | "incomplete" | "optional"; missing?: string; why?: string };
};

/**
 * Settings shell — one section at a time, inactive panels stay mounted so
 * unsaved edits survive switching.
 *
 * Professional redo (owner 2026-12-26): the previous version only removed
 * scrollTo(top). That was not enough — the browser still jumped because the
 * section itself carried the hash id (anchor target), panel heights differ
 * (scroll clamping), and tab semantics were half-declared. Now:
 * - WAI-APG tabs pattern complete: tablist/tab/tabpanel, aria-controls /
 *   aria-labelledby, roving tabindex, Arrow keys (RTL-aware), Home/End.
 * - Scroll position is preserved by keeping the tab strip at the same
 *   viewport offset across a switch, whenever the new panel is tall enough.
 * - The hash is state, not an anchor: panels use panel-<id>, sections carry
 *   data-section, so #scheduling never triggers a browser anchor jump.
 * - Active tab is scrolled into view inside the strip only (inline), the
 *   page itself never moves for that.
 */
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
  const stripRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingStripTop = useRef<number | null>(null);
  const pendingActivate = useRef(false);
  const panelRefs = useRef(new Map<string, HTMLDivElement>());

  const scrollTabIntoStrip = useCallback((id: string) => {
    const strip = stripRef.current;
    const tab = tabRefs.current.get(id);
    if (!strip || !tab) return;
    const stripRect = strip.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    if (tabRect.left < stripRect.left || tabRect.right > stripRect.right) {
      strip.scrollBy({ left: tabRect.left - stripRect.left - 12, behavior: "auto" });
    }
  }, []);

  const activate = useCallback(
    (id: string, opts: { focus?: boolean; updateHash?: boolean } = {}) => {
      if (!sections.some((s) => s.id === id)) return;
      // Remember where the strip sits in the viewport; restore after render
      // so switching sections never throws the owner to the page top.
      pendingStripTop.current = stripRef.current?.getBoundingClientRect().top ?? null;
      pendingActivate.current = true;
      setActive(id);
      if (opts.updateHash !== false) history.replaceState(null, "", `#${id}`);
      if (opts.focus) tabRefs.current.get(id)?.focus({ preventScroll: true });
    },
    [sections],
  );

  // After a switch, put the strip back at the same viewport offset (clamped
  // by the document height — a short panel cannot hold a deep scroll, and
  // pretending otherwise would be the old jump in disguise).
  useEffect(() => {
    const wanted = pendingStripTop.current;
    const activated = pendingActivate.current;
    pendingStripTop.current = null;
    pendingActivate.current = false;
    scrollTabIntoStrip(active);
    if (!activated) return;
    // Mobile (owner 2026-12-27: «وقت الإرسال وحدوده» would not open): the
    // scroll-preserve delta fought the shorter panel — the document clamped
    // and the opened section landed off-screen, so the tap looked dead.
    // On small screens, bring the opened panel directly under the sticky
    // strip instead; desktop keeps the preserve behaviour.
    if (window.innerWidth < 768) {
      const panel = panelRefs.current.get(active);
      const strip = stripRef.current;
      if (panel && strip) {
        // Strip is not sticky on mobile (a wrapped 12-tab strip would eat
        // the screen); land the panel under the 64px topbar instead.
        const panelTop = panel.getBoundingClientRect().top;
        if (panelTop < 76 || panelTop > window.innerHeight * 0.6) {
          window.scrollBy({ top: panelTop - 76, behavior: "auto" });
        }
      }
      return;
    }
    if (wanted == null || !stripRef.current) return;
    const delta = stripRef.current.getBoundingClientRect().top - wanted;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "auto" });
  }, [active, scrollTabIntoStrip]);

  // Deep links / back-forward: hash is section state, never an anchor jump.
  useEffect(() => {
    const apply = () => {
      const h = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      if (h && sections.some((s) => s.id === h)) activate(h, { updateHash: false });
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const idx = sections.findIndex((s) => s.id === active);
    if (idx < 0) return;
    const rtl = document.documentElement.dir === "rtl";
    // In RTL the visually-next tab is to the left.
    const nextKey = rtl ? "ArrowLeft" : "ArrowRight";
    const prevKey = rtl ? "ArrowRight" : "ArrowLeft";
    let target: number | null = null;
    if (e.key === nextKey) target = (idx + 1) % sections.length;
    else if (e.key === prevKey) target = (idx - 1 + sections.length) % sections.length;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = sections.length - 1;
    if (target == null) return;
    e.preventDefault();
    activate(sections[target].id, { focus: true });
  };

  // Children arrive rendered by the server (<section data-section=…>), so
  // panel identity comes from data-section / order, never props.id alone —
  // see panel-id.ts (all panels hidden, owner 2026-12-27).
  const panels = Children.toArray(children).filter(isValidElement) as React.ReactElement<{
    id?: string;
    "data-section"?: string;
  }>[];

  const groups: { label: string; items: ShellSection[] }[] = [];
  for (const sec of sections) {
    const g = groups.find((x) => x.label === sec.group);
    if (g) g.items.push(sec);
    else groups.push({ label: sec.group, items: [sec] });
  }

  return (
    <div data-settings-shell className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-5">
      <nav
        aria-label="أقسام الإعدادات"
        className="mb-5 rounded-[22px] border bg-card/95 p-2 shadow-sm backdrop-blur-md sm:sticky sm:top-16 sm:z-20 lg:mb-0"
      >
        <div
          ref={stripRef}
          role="tablist"
          aria-label="أقسام الإعدادات"
          aria-orientation="vertical"
          onKeyDown={onKeyDown}
          className="flex flex-col gap-3"
        >
          {groups.map((g) => (
            <div key={g.label} role="group" aria-label={g.label}>
              <div aria-hidden className="px-2.5 pb-1 text-[13px] font-extrabold text-muted-foreground">{g.label}</div>
              <div className="flex flex-wrap gap-1 lg:flex-col lg:flex-nowrap">
                {g.items.map((sec) => {
                  const on = active === sec.id;
                  const danger = sec.id === "danger";
                  return (
                    <button
                      key={sec.id}
                      ref={(el) => {
                        if (el) tabRefs.current.set(sec.id, el);
                        else tabRefs.current.delete(sec.id);
                      }}
                      id={`tab-${sec.id}`}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      aria-controls={`panel-${sec.id}`}
                      tabIndex={on ? 0 : -1}
                      onClick={() => activate(sec.id)}
                      className={cn(
                        "inline-flex min-h-11 flex-1 basis-[46%] cursor-pointer touch-manipulation items-center gap-2 rounded-[18px] px-3 text-start text-sm transition-colors duration-150 lg:flex-none lg:basis-auto [&_svg]:size-4 [&_svg]:shrink-0",
                        on
                          ? danger
                            ? "bg-destructive/10 font-extrabold text-destructive ring-1 ring-destructive/30"
                            : "bg-gradient-to-l from-[#046077] to-[#0b3556] font-extrabold text-white shadow-sm"
                          : danger
                            ? "font-semibold text-destructive hover:bg-destructive/5"
                            : "font-semibold text-muted-foreground hover:bg-gradient-to-l from-[#046077]/[0.06] to-transparent hover:text-foreground",
                      )}
                    >
                      <span className={cn("shrink-0", !on && (danger ? "text-destructive/70" : "text-primary/70"))} aria-hidden="true">{sec.icon}</span>
                      <span className="min-w-0 flex-1">{sec.label}</span>
                      {sec.status && sec.status.state !== "optional" ? (
                        <span className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-xs font-extrabold",
                          on
                            ? "bg-white/20 text-white"
                            : sec.status.state === "complete"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
                        )}>
                          {sec.status.state === "complete" ? "مكتمل" : "ناقص"}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </nav>

      <div className="min-w-0">
      {panels.map((child, index) => {
        const id = resolvePanelId(child.props, index, sections.map((s) => s.id));
        const on = id === active;
        return (
          <div
            key={id}
            ref={(el) => {
              if (el) panelRefs.current.set(id, el);
              else panelRefs.current.delete(id);
            }}
            id={`panel-${id}`}
            role="tabpanel"
            aria-labelledby={`tab-${id}`}
            hidden={!on}
          >
            {child}
          </div>
        );
      })}
      </div>
    </div>
  );
}
