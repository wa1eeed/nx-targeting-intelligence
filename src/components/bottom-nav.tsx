"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { MoreHorizontal, X } from "lucide-react";
import { NAV_ITEMS, isNavActive } from "@/components/nav-items";
import { cn } from "@/lib/utils";

const TAB_HREFS = ["/", "/targeting", "/opportunities", "/messages"];
const TABS = NAV_ITEMS.filter((i) => TAB_HREFS.includes(i.href)).map((i) => ({ ...i, label: i.href === "/" ? "القيادة" : i.label, exact: i.href === "/" }));
const MORE = NAV_ITEMS.filter((i) => !TAB_HREFS.includes(i.href));

/** App-style bottom tab bar for mobile; a "More" sheet holds the rest. */
export function BottomNav({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const moreActive = MORE.some((m) => isNavActive(pathname, m.href));
  const moreHasBadge = MORE.some((m) => badges[m.href]);

  return (
    <>
      <nav
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t-2 border-orange-500 bg-slate-950 text-white shadow-pop"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-5 h-16">
          {TABS.map((t) => {
            const active = isNavActive(pathname, t.href);
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors relative",
                  active ? "text-white" : "text-slate-400",
                )}
              >
                {active ? <span className="absolute top-0 h-1 w-10 bg-orange-500" /> : null}
                <span className="relative">
                  <Icon className={cn("size-5 transition-transform", active && "scale-110")} />
                  {badges[t.href] ? (
                    <span className="absolute -top-1.5 -left-2 inline-flex min-w-4 items-center justify-center rounded-sm bg-orange-500 px-1 text-[10px] text-slate-950 leading-none h-[18px] font-bold text-white tabular-nums ring-2 ring-background" dir="ltr">
                      {badges[t.href] > 99 ? "99+" : badges[t.href]}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate px-0.5">{t.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={cn("flex flex-col items-center justify-center gap-0.5 text-xs font-medium", moreActive ? "text-white" : "text-slate-400")}
          >
            <span className="relative">
              <MoreHorizontal className="size-5" />
              {moreHasBadge ? <span className="absolute -top-1 -left-1 size-2 rounded-full bg-orange-500 ring-2 ring-slate-950" /> : null}
            </span>
            المزيد
          </button>
        </div>
      </nav>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="md:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content
            className="md:hidden fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-lg border-t-4 border-orange-500 bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom focus:outline-none"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="flex items-center justify-between mb-2">
              <Dialog.Title className="text-sm font-bold">كل الأقسام</Dialog.Title>
              <Dialog.Close className="grid size-11 place-items-center text-muted-foreground" aria-label="إغلاق"><X className="size-5" /></Dialog.Close>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {MORE.map((m) => {
                const active = isNavActive(pathname, m.href);
                const Icon = m.icon;
                return (
                  <Link
                    key={m.href}
                    href={m.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "relative flex flex-col items-center justify-center gap-1.5 rounded-md border p-3 text-center text-xs font-medium transition-colors",
                      active ? "border-primary/40 bg-primary/10 text-primary" : "border-border/70 text-muted-foreground hover:bg-accent",
                    )}
                  >
                    {badges[m.href] ? (
                      <span className="absolute top-1.5 left-1.5 inline-flex min-w-4 items-center justify-center rounded-sm bg-orange-500 px-1 text-[10px] text-slate-950 leading-none h-[18px] font-bold text-white tabular-nums" dir="ltr">
                        {badges[m.href] > 99 ? "99+" : badges[m.href]}
                      </span>
                    ) : null}
                    <Icon className="size-5" />
                    <span className="leading-tight">{m.label}</span>
                  </Link>
                );
              })}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
