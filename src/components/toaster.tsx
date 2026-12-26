"use client";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Flash } from "@/lib/flash";
import { playSound, soundForFlash } from "@/lib/sounds";

const STYLE: Record<Flash["type"], { icon: any; ring: string; tint: string; fg: string }> = {
  success: { icon: CheckCircle2, ring: "ring-emerald-500/30", tint: "bg-emerald-500/10", fg: "text-emerald-700 dark:text-emerald-300" },
  error: { icon: AlertCircle, ring: "ring-destructive/30", tint: "bg-destructive/10", fg: "text-destructive" },
  info: { icon: Info, ring: "ring-primary/30", tint: "bg-primary/10", fg: "text-primary" },
};

/**
 * Reads flash messages passed from the server layout (one per server action)
 * and shows them as toasts at the TOP of the page (owner 2026-12-27),
 * auto-dismissing after exactly 3 seconds, then clears the cookie so a
 * reload never replays an old message.
 */
export function Toaster({ flash }: { flash: Flash | null }) {
  const [items, setItems] = useState<Flash[]>([]);
  const lastId = useRef<string | null>(null);

  useEffect(() => {
    if (!flash || flash.id === lastId.current) return;
    lastId.current = flash.id;
    setItems((cur) => [...cur, flash]);
    playSound(soundForFlash(flash.type, flash.message));
    document.cookie = "nx_flash=; path=/; max-age=0";
    const id = flash.id;
    const t = setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== id)), 3000);
    return () => clearTimeout(t);
  }, [flash?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = (id: string) => setItems((cur) => cur.filter((x) => x.id !== id));

  if (!items.length) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[70] flex flex-col items-center gap-2 px-3">
      {items.map((t) => {
        const s = STYLE[t.type];
        const Icon = s.icon;
        return (
          <div
            key={t.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-center gap-2.5 rounded-xl border border-border/70 bg-card px-3.5 py-2.5 shadow-pop ring-1 animate-in",
              s.ring,
            )}
          >
            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", s.tint, s.fg)}>
              <Icon className="size-4" />
            </span>
            <span className="text-sm font-medium max-w-[70vw] sm:max-w-sm">{t.message}</span>
            {t.href ? (
              <Link href={t.href} onClick={() => dismiss(t.id)} className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground hover:bg-primary/90">
                {t.hrefLabel ?? "فتح"}
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="ms-1 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label="إغلاق"
            >
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
