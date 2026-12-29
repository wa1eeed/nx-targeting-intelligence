"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavActive } from "@/components/nav-items";
import { cn } from "@/lib/utils";
import { NxLogo } from "@/components/nx-logo";

const NAV_GROUPS = ["شغل اليوم", "البيع", "النمو والأدوات"] as const;

/** Sidebar (design system v3): three clear groups, one-line items, the count
 *  badge sits right next to its label (never detached at the far edge), and
 *  icons keep a comfortable inset from the edge. */
export function Sidebar({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-l border-border bg-card md:flex">
      <div className="flex h-14 items-center gap-2.5 border-b border-border px-5">
        <NxLogo className="h-8 w-auto" />
        <div className="leading-tight">
          <div className="text-[15px] font-extrabold leading-[1.3]" dir="ltr">iSales</div>
          <div className="text-xs leading-[1.3] text-muted-foreground">NX Solutions</div>
        </div>
      </div>
      <nav aria-label="التنقل الرئيسي" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group}>
            <div className="px-3 pb-1.5 text-xs font-extrabold text-muted-foreground">{group}</div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                const count = badges[item.href];
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                    title={"hint" in item && item.hint ? item.hint : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 text-sm transition-colors",
                      active
                        ? "bg-accent font-extrabold text-accent-foreground"
                        : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}>
                    <Icon aria-hidden className={cn("size-[18px] shrink-0", active ? "text-primary" : "text-muted-foreground/80")} />
                    <span className="truncate">{item.label}</span>
                    {count ? (
                      <span className="num inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold leading-none text-primary-foreground" dir="ltr">
                        {count > 99 ? "99+" : count}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
        NX Solutions · <span dir="ltr">iSales</span>
      </div>
    </aside>
  );
}
