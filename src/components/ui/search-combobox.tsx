"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { facetMatchesQuery, type FacetOption } from "@/lib/taxonomy";

/**
 * SearchCombobox — searchable replacement for huge native <select>
 * filter lists (owner 2026-12-31: sector/city dropdowns were giant
 * and duplicated). Type to filter (Arabic/English aliases), arrow
 * keys + Enter, Esc closes, count beside every option, clear button.
 *
 * Form contract: renders a hidden input `name` with the chosen value
 * and dispatches a bubbling `change` on it, so AutoFilterForm applies
 * immediately exactly like a native select. The search text input is
 * unnamed and marked data-auto-filter-ignore so typing never applies
 * the filter by itself.
 */
export function SearchCombobox({
  name,
  value,
  options,
  allLabel,
  ariaLabel,
  searchPlaceholder,
  className,
}: {
  name: string;
  value: string;
  options: FacetOption[];
  allLabel: string;
  ariaLabel: string;
  searchPlaceholder: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value) ?? null;
  const visible = useMemo(
    () => options.filter((o) => facetMatchesQuery(o, query)),
    [options, query],
  );

  useEffect(() => {
    if (!open) return;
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
    if (!hidden || hidden.value === next) return;
    hidden.value = next;
    hidden.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      setHighlight((h) => {
        const n = visible.length + 1; // +1 for the "all" row
        return (h + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
      });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      choose(highlight === 0 ? "" : visible[highlight - 1]?.value ?? "");
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  }

  const rowCls = (active: boolean, highlighted: boolean) =>
    cn(
      "flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 text-start text-sm",
      highlighted && "bg-accent",
      active ? "font-bold text-primary" : "font-semibold",
    );

  return (
    <div ref={rootRef} className={cn("relative shrink-0", className)}>
      <input ref={hiddenRef} type="hidden" name={name} defaultValue={value} />
      <div className="flex min-h-11 items-center gap-1 rounded-[10px] border border-input bg-card px-2 shadow-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          ref={inputRef}
          type="text"
          data-auto-filter-ignore="1"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={ariaLabel}
          autoComplete="off"
          value={open ? query : selected?.label ?? ""}
          placeholder={open ? searchPlaceholder : allLabel}
          onFocus={() => { setOpen(true); setHighlight(0); }}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setHighlight(0); }}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:font-semibold placeholder:text-muted-foreground"
        />
        {value ? (
          <button
            type="button"
            aria-label={`مسح ${ariaLabel}`}
            onClick={() => choose("")}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : (
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        )}
      </div>
      {open ? (
        <div
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute start-0 top-full z-50 mt-1 max-h-72 w-64 max-w-[85vw] overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-lg"
        >
          <button type="button" role="option" aria-selected={!value}
            className={rowCls(!value, highlight === 0)}
            onMouseEnter={() => setHighlight(0)}
            onClick={() => choose("")}>
            {!value ? <Check className="size-4 shrink-0" aria-hidden /> : <span className="size-4 shrink-0" />}
            <span className="min-w-0 flex-1 truncate">{allLabel}</span>
          </button>
          {visible.map((o, i) => (
            <button key={o.value} type="button" role="option" aria-selected={o.value === value}
              className={rowCls(o.value === value, highlight === i + 1)}
              onMouseEnter={() => setHighlight(i + 1)}
              onClick={() => choose(o.value)}>
              {o.value === value ? <Check className="size-4 shrink-0" aria-hidden /> : <span className="size-4 shrink-0" />}
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-bold tabular-nums text-muted-foreground">{o.count}</span>
            </button>
          ))}
          {visible.length === 0 ? (
            <p className="px-3 py-3 text-sm font-semibold text-muted-foreground">ما فيه نتيجة مطابقة</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
