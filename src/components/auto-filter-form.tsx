"use client";
import { useEffect, useLayoutEffect, useRef, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { SEARCH_DEBOUNCE_MS, filterParamsFromEntries } from "@/lib/auto-filter";

/**
 * AutoFilterForm — wraps a server-rendered GET filter toolbar and makes
 * every control apply immediately (owner 2026-12-31, platform-wide):
 * selects/checkboxes on change, search text after a short debounce,
 * Enter applies at once. No «تطبيق» button. URL params update via
 * router.replace (scroll kept), pagination resets, and a subtle
 * spinner shows while the list/counts refresh.
 *
 * Flicker fix (owner 2026-12-31, city filter): the controls are
 * server-rendered uncontrolled (defaultValue). While router.replace
 * re-renders the page, React reuses the DOM nodes with a NEW
 * defaultValue, and a native <select> briefly paints the newly
 * selected label at its old auto width — the city name flashed
 * outside its field, then settled. Fix: snapshot every control's
 * value the moment the user changes it and re-apply that snapshot
 * in a layout effect (before paint) on every render, so the field
 * always shows the chosen value inside a stable-width control.
 * External navigation (clear-filters link, bucket tabs) clears the
 * snapshot so stale values never come back.
 */
export function AutoFilterForm({
  className,
  role,
  children,
}: {
  className?: string;
  role?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const snapshot = useRef<Map<string, string>>(new Map());
  const appliedQs = useRef<string | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // External navigation (not our own apply): drop the snapshot.
  const currentQs = searchParams.toString();
  useEffect(() => {
    if (appliedQs.current !== null && currentQs !== appliedQs.current && !pending) {
      snapshot.current.clear();
      appliedQs.current = null;
    }
  }, [currentQs, pending]);

  // Before paint, force controls back to the user's chosen values.
  useLayoutEffect(() => {
    const form = formRef.current;
    if (!form || snapshot.current.size === 0) return;
    snapshot.current.forEach((value, name) => {
      form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[name="${CSS.escape(name)}"]`).forEach((el) => {
        if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
          const checked = value.split("\u0001").includes(el.value);
          if (el.checked !== checked) el.checked = checked;
        } else if (el.value !== value) {
          el.value = value;
        }
      });
    });
  });

  function capture(form: HTMLFormElement) {
    const next = new Map<string, string>();
    new FormData(form).forEach((v, k) => {
      if (typeof v !== "string") return;
      next.set(k, next.has(k) ? `${next.get(k)}\u0001${v}` : v);
    });
    // Unchecked checkboxes are absent from FormData; record empty so
    // the layout effect unchecks them after a re-render too.
    form.querySelectorAll<HTMLInputElement>('input[type="checkbox"][name], input[type="radio"][name]').forEach((el) => {
      if (!next.has(el.name)) next.set(el.name, "");
    });
    snapshot.current = next;
  }

  function apply(form: HTMLFormElement) {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    capture(form);
    const entries: [string, string][] = [];
    new FormData(form).forEach((v, k) => { if (typeof v === "string") entries.push([k, v]); });
    const qs = filterParamsFromEntries(entries).toString();
    appliedQs.current = qs;
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  return (
    <form
      ref={formRef}
      method="get"
      role={role}
      aria-busy={pending || undefined}
      className={cn("relative", className)}
      onSubmit={(e) => { e.preventDefault(); apply(e.currentTarget); }}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        // CitySearchDropdown dispatches change on its hidden input.
        if (t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && (t.type === "checkbox" || t.type === "radio" || t.type === "hidden"))) {
          apply(e.currentTarget);
        }
      }}
      onInput={(e) => {
        const t = e.target as HTMLElement;
        // Dropdown search text filters its own list, never the page.
        if (t instanceof HTMLInputElement && t.dataset.autoFilterIgnore) return;
        if (t instanceof HTMLInputElement && (t.type === "text" || t.type === "search" || t.type === "")) {
          const form = e.currentTarget;
          capture(form);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => apply(form), SEARCH_DEBOUNCE_MS);
        }
      }}
    >
      {children}
      {pending ? (
        <span role="status" aria-label="جاري تحديث النتائج" className="pointer-events-none absolute -bottom-1 start-2 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          يحدّث…
        </span>
      ) : null}
    </form>
  );
}
