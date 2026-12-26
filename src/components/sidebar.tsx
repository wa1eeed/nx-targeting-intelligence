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
      <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-sm bg-orange-500 px-1.5 text-xs font-extrabold text-slate-950 tabular-nums" dir="ltr">
        {badges[href] > 99 ? "99+" : badges[href]}
      </span>
    ) : null;
  return (
    <aside className="signal-rail hidden md:flex w-[17rem] shrink-0 flex-col sticky top-0 h-screen">
      <div className="flex items-center gap-3 px-5 h-[4.5rem] border-b border-white/10">
        <span className="grid h-11 w-16 shrink-0 place-items-center rounded-md bg-white px-1.5"><NxLogo className="h-8 w-auto" /></span>
        <div className="leading-tight">
          <div className="text-base font-extrabold tracking-tight text-white">iSales</div>
          <div className="text-xs font-bold text-orange-300">NX Targeting Intelligence</div>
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
                "group relative flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-white text-slate-950 font-extrabold shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white",
              )}
            >
              {active ? <span className="absolute inset-y-0 right-0 w-1 bg-orange-500" /> : null}
              <Icon className={cn("size-[18px] shrink-0 transition-transform", !active && "group-hover:scale-110")} />
              <span className="min-w-0 leading-tight">{item.label}{"hint" in item && item.hint ? <span className={cn("block truncate text-xs font-normal", active ? "text-slate-600" : "text-slate-400")}>{item.hint}</span> : null}</span>
              <Badge href={item.href} />
            </Link>
          );
        })}

        <div className="pt-3 mt-2 border-t border-white/10">
          <div className="px-3 pb-1.5 text-xs font-bold tracking-wide text-slate-400">أدوات</div>
          {secondaryNav.map((item) => {
            const active = isNavActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-[13px] transition-colors",
                  active ? "bg-white/10 text-white font-bold" : "text-slate-400 hover:bg-white/10 hover:text-white",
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
      <div className="p-4 text-xs text-slate-400 border-t border-white/10 leading-relaxed">
        العقل: Claude Cowork · الذاكرة ومركز القيادة: هذه المنصة
      </div>
    </aside>
  );
}
