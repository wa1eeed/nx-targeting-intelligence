"use client";
import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";

/** «المزيد» overflow menu for a message card (owner 2026-12-29): secondary
 *  and destructive actions live here so «اعتماد» stays the one clear
 *  primary action on the card. Closes on outside click / Escape; items
 *  are 44px targets supplied by the caller. */
export function MessageMoreMenu({ children, label = "إجراءات إضافية" }: { children: React.ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-input bg-card px-3.5 text-sm font-bold text-muted-foreground shadow-xs transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <MoreHorizontal className="size-4" />
        المزيد
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-[calc(100%+6px)] z-30 w-64 max-w-[calc(100vw-2rem)] space-y-0.5 rounded-xl border border-border bg-card p-1.5 shadow-lg"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
