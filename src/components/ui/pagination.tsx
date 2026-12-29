import Link from "next/link";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** URL-driven pagination for server lists. Preserves the current filters (passed as
 *  `params`) and drives the page via a `page` query param. RTL-aware: "السابق" sits on
 *  the right, "التالي" on the left. Renders nothing for a single page. */
export function Pagination({
  total,
  page,
  pageSize,
  basePath,
  params = {},
  paramName = "page",
}: {
  total: number;
  page: number;
  pageSize: number;
  basePath: string;
  params?: Record<string, string | undefined>;
  /** Query param driving THIS list — distinct per list when a page holds
   *  several paginated lists (followups schedule/retarget/queue). */
  paramName?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const current = Math.min(Math.max(1, page), pages);

  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set(paramName, String(p));
    const qs = sp.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };

  // Windowed page list: 1 … current-1 current current+1 … last
  const nums: (number | "…")[] = [];
  const add = (n: number) => nums.push(n);
  const lo = Math.max(2, current - 1);
  const hi = Math.min(pages - 1, current + 1);
  add(1);
  if (lo > 2) nums.push("…");
  for (let n = lo; n <= hi; n++) add(n);
  if (hi < pages - 1) nums.push("…");
  if (pages > 1) add(pages);

  const from = (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);

  const navBtn = "inline-flex min-h-11 items-center gap-1 rounded-[10px] border border-input bg-card px-3 text-sm font-bold shadow-xs transition-colors hover:border-primary/40 hover:text-primary";
  const disabled = "pointer-events-none opacity-40";

  return (
    <nav className="mt-5 flex flex-col items-center justify-between gap-3 sm:flex-row" aria-label="ترقيم الصفحات">
      <span className="num text-[13px] text-muted-foreground">{from}–{to} من {total}</span>
      <div className="flex items-center gap-1">
        <Link href={href(current - 1)} className={cn(navBtn, current <= 1 && disabled)} aria-label="السابق" aria-disabled={current <= 1}>
          <ChevronRight className="size-4" />السابق
        </Link>
        <div className="hidden items-center gap-1 sm:flex">
          {nums.map((n, i) =>
            n === "…" ? (
              <span key={`e${i}`} className="px-1.5 text-muted-foreground">…</span>
            ) : (
              <Link
                key={n}
                href={href(n)}
                aria-current={n === current ? "page" : undefined}
                aria-label={`صفحة ${n}`}
                className={cn(
                  "num inline-flex min-h-11 min-w-11 items-center justify-center rounded-[10px] text-sm font-bold transition-colors",
                  n === current ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary",
                )}
              >
                {n}
              </Link>
            ),
          )}
        </div>
        <span className="text-xs text-muted-foreground tabular-nums sm:hidden">صفحة {current} / {pages}</span>
        <Link href={href(current + 1)} className={cn(navBtn, current >= pages && disabled)} aria-label="التالي" aria-disabled={current >= pages}>
          التالي<ChevronLeft className="size-4" />
        </Link>
      </div>
    </nav>
  );
}

/** Parse a 1-based page number from a search param. */
export function parsePage(raw?: string): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

/** Clamp a requested page to the real page count (stale ?page=99 links land
 *  on the last page instead of an empty list). */
export function clampPage(page: number, total: number, pageSize: number): number {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return Math.min(Math.max(1, page), pages);
}

/** Slice one page out of an in-memory list with the page clamped first —
 *  for grouped/derived lists whose total is known only after filtering. */
export function paginate<T>(items: T[], page: number, pageSize: number): { pageItems: T[]; page: number; total: number } {
  const total = items.length;
  const current = clampPage(page, total, pageSize);
  return { pageItems: items.slice((current - 1) * pageSize, current * pageSize), page: current, total };
}
