"use client";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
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
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function apply(form: HTMLFormElement) {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const entries: [string, string][] = [];
    new FormData(form).forEach((v, k) => { if (typeof v === "string") entries.push([k, v]); });
    const qs = filterParamsFromEntries(entries).toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  return (
    <form
      method="get"
      role={role}
      aria-busy={pending || undefined}
      className={cn("relative", className)}
      onSubmit={(e) => { e.preventDefault(); apply(e.currentTarget); }}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && (t.type === "checkbox" || t.type === "radio"))) {
          apply(e.currentTarget);
        }
      }}
      onInput={(e) => {
        const t = e.target as HTMLElement;
        if (t instanceof HTMLInputElement && (t.type === "text" || t.type === "search" || t.type === "")) {
          const form = e.currentTarget;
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
