"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FacetOption } from "@/lib/taxonomy";

/**
 * City dropdown with search inside the panel (owner 2026-12-31):
 * button shows the selected city or «كل المدن», panel anchored under
 * the button with a search field at its top, stored city values as-is
 * with counts. Hidden input dispatches change so AutoFilterForm
 * applies immediately; search text never applies the filter itself.
 */
export function CitySearchDropdown({
  name,
  value,
  options,
  className,
}: {
  name: string;
  value: string;
  options: FacetOption[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value) ?? null;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function choose(next: string) {
    setOpen(false);
    setQuery("");
    const hidden = hiddenRef.current;
    if (hidden && hidden.value !== next) {
      hidden.value = next;
      hidden.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  return (
    <div ref={rootRef} className={cn("relative shrink-0", className)}>
      <input ref={hiddenRef} type="hidden" name={name} defaultValue={value} />
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="المدينة"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[10px] border border-input bg-card px-3 text-sm font-semibold shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="truncate">{selected ? selected.label : "كل المدن"}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="absolute inset-inline-start-0 top-full z-50 mt-1.5 w-64 max-w-[85vw] overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          <div className="relative border-b border-border p-2">
            <Search className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              data-auto-filter-ignore="1"
              onChange={(e) => { setQuery(e.target.value); setHighlight(0); }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
                if (e.key === "ArrowDown") { e.preventDefault(); setHighlight((h) => Math.min(h + 1, visible.length)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setHighlight((h) => Math.max(h - 1, 0)); }
                if (e.key === "Enter") {
                  e.preventDefault();
                  choose(highlight === 0 ? "" : visible[highlight - 1]?.value ?? "");
                }
              }}
              placeholder="ابحث عن مدينة…"
              aria-label="ابحث عن مدينة"
              className="min-h-10 w-full rounded-lg border border-input bg-background pr-9 pl-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <ul id={listId} role="listbox" aria-label="المدينة" className="max-h-72 overflow-y-auto p-1.5">
            <li>
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => choose("")}
                className={cn(
                  "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-sm font-semibold hover:bg-muted",
                  highlight === 0 && "bg-muted",
                )}
              >
                <span>كل المدن</span>
                {!value ? <Check className="size-4 text-primary" /> : null}
              </button>
            </li>
            {visible.map((o, i) => (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  onClick={() => choose(o.value)}
                  onMouseEnter={() => setHighlight(i + 1)}
                  className={cn(
                    "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-sm hover:bg-muted",
                    highlight === i + 1 && "bg-muted",
                    o.value === value && "font-bold text-primary",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate">{o.label}</span>
                    {o.value === value ? <Check className="size-4 shrink-0" /> : null}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{o.count}</span>
                </button>
              </li>
            ))}
            {visible.length === 0 ? (
              <li className="px-2.5 py-3 text-center text-sm text-muted-foreground">ما فيه مدينة بهذا الاسم</li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
