import Link from "next/link";
import { cn } from "@/lib/utils";

export type UrlTab = {
  key: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
};

/**
 * URL tabs (Wave 3): the active tab lives in `?tab=`, so deep links land on
 * the right tab, refresh keeps your place, and only the active panel is
 * rendered by the page. Counts ride along in the tab itself.
 */
export function UrlTabs({
  tabs,
  active,
  basePath,
  param = "tab",
}: {
  tabs: UrlTab[];
  active: string;
  basePath: string;
  param?: string;
}) {
  return (
    <nav aria-label="تبويبات" className="mb-4 flex w-full max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-[10px] border border-border bg-muted/70 p-1 sm:w-fit">
      {tabs.map((t) => {
        const on = active === t.key;
        return (
          <Link scroll={false}
            key={t.key}
            href={`${basePath}?${param}=${t.key}`}
            aria-current={on ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-center text-[13px] font-bold leading-tight transition-colors sm:flex-none sm:px-3.5 sm:text-sm",
              on
                ? "bg-card text-primary shadow-xs ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.icon ? <span className={cn(on && "text-primary")}>{t.icon}</span> : null}
            {t.label}
            {typeof t.count === "number" ? (
              <span aria-label={`${t.count} عنصر`} className={cn("inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[13px] font-extrabold tabular-nums", t.count === 0 ? "bg-muted text-muted-foreground/70" : on ? "bg-primary text-primary-foreground" : "bg-primary/15 text-primary")}>
                {t.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Resolve ?tab= against known keys, falling back to the first tab. */
export function resolveTab(param: string | undefined, keys: string[], fallback?: string): string {
  return param && keys.includes(param) ? param : (fallback ?? keys[0]);
}
