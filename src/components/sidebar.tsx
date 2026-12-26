"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavActive } from "@/components/nav-items";
import { cn } from "@/lib/utils";
import { NxLogo } from "@/components/nx-logo";

const primaryNav = NAV_ITEMS.filter((i) => i.primary);
const secondaryNav = NAV_ITEMS.filter((i) => !i.primary);

export function Sidebar({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  const Badge = ({ href }: { href: string }) =>
    badges[href] ? (
      <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-white tabular-nums" dir="ltr">
        {badges[href] > 99 ? "99+" : badges[href]}
      </span>
    ) : null;
  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-l border-border/70 glass sticky top-0 h-screen">
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-border/70">
        <NxLogo className="h-10 w-auto" />
        <div className="leading-tight">
          <div className="text-sm font-extrabold tracking-tight">NX Targeting</div>
          <div className="text-xs text-primary font-bold">Intelligence</div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {primaryNav.map((item) => {
          const active = isNavActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {active ? <span className="absolute inset-y-1.5 right-0 w-1 rounded-full grad-bg" /> : null}
              <Icon className={cn("size-[18px] shrink-0 transition-transform", !active && "group-hover:scale-110")} />
              <span className="min-w-0 leading-tight">{item.label}{"hint" in item && item.hint ? <span className="block truncate text-xs font-normal text-muted-foreground">{item.hint}</span> : null}</span>
              <Badge href={item.href} />
            </Link>
          );
        })}

        <div className="pt-3 mt-2 border-t border-border/70">
          <div className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">أدوات</div>
          {secondaryNav.map((item) => {
            const active = isNavActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-[13px] transition-colors",
                  active ? "text-primary font-medium" : "text-muted-foreground/80 hover:bg-accent hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                <Badge href={item.href} />
              </Link>
            );
          })}
        </div>
      </nav>
      <div className="p-4 text-xs text-muted-foreground border-t border-border leading-relaxed">
        العقل: Claude Cowork · الذاكرة ومركز القيادة: هذه المنصة
      </div>
    </aside>
  );
}
