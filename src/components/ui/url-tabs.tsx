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
    <nav aria-label="تبويبات" className="mb-4 grid w-full max-w-full grid-cols-3 items-center gap-1 rounded-xl bg-muted/60 p-1 sm:flex sm:w-fit sm:overflow-x-auto sm:no-scrollbar">
      {tabs.map((t) => {
        const on = active === t.key;
        return (
          <Link scroll={false}
            key={t.key}
            href={`${basePath}?${param}=${t.key}`}
            aria-current={on ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-center text-[13px] font-semibold leading-tight transition-colors sm:shrink-0 sm:px-3.5 sm:text-sm",
              on
                ? "bg-background text-foreground shadow-sm ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.icon ? <span className={cn(on && "text-primary")}>{t.icon}</span> : null}
            {t.label}
            {typeof t.count === "number" ? (
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold tabular-nums", on ? "bg-primary/15 text-primary" : "bg-muted-foreground/15")}>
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
