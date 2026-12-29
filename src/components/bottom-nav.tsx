"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { MoreHorizontal, X } from "lucide-react";
import { NAV_ITEMS, isNavActive } from "@/components/nav-items";
import { cn } from "@/lib/utils";

const TAB_HREFS = ["/", "/messages", "/inbox", "/followups"];
const TABS = NAV_ITEMS.filter((i) => TAB_HREFS.includes(i.href)).map((i) => ({ ...i, label: i.href === "/followups" ? "المتابعة" : i.href === "/inbox" ? "الردود" : i.label, exact: i.href === "/" }));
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
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card shadow-[0_-4px_16px_hsl(217_35%_16%/0.06)] md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid h-[60px] grid-cols-5 px-1">
          {TABS.map((t) => {
            const active = isNavActive(pathname, t.href);
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                aria-label={badges[t.href] ? `${t.label} — ${badges[t.href]} ينتظرك` : undefined}
                className={cn(
                  "relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-[10px] text-xs font-bold leading-[1.35] transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                
                <span className={cn("relative flex h-7 w-12 items-center justify-center rounded-full", active && "bg-accent")}>
                  <Icon aria-hidden strokeWidth={2} className="size-5" />
                  {badges[t.href] ? (
                    <span aria-hidden className="absolute -top-2 -left-2.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-extrabold leading-none text-primary-foreground tabular-nums ring-2 ring-background" dir="ltr">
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
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={moreHasBadge ? "المزيد — فيه أقسام تنتظرك" : "المزيد"}
            className={cn("flex min-h-11 flex-col items-center justify-center gap-0.5 text-xs font-bold leading-[1.35]", moreActive ? "text-primary" : "text-muted-foreground")}
          >
            <span className="relative flex h-7 w-12 items-center justify-center">
              <MoreHorizontal aria-hidden strokeWidth={2} className="size-5" />
              {moreHasBadge ? <span aria-hidden className="absolute -top-0.5 left-1.5 size-2.5 rounded-full bg-primary ring-2 ring-background" /> : null}
            </span>
            المزيد
          </button>
        </div>
      </nav>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="md:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content
            className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop focus:outline-none md:hidden"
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
                    aria-current={active ? "page" : undefined}
                    aria-label={badges[m.href] ? `${m.label} — ${badges[m.href]} ينتظرك` : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "relative flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-center text-[13px] font-bold transition-colors",
                      active ? "border-primary/40 bg-accent text-primary" : "border-border text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {badges[m.href] ? (
                      <span aria-hidden className="absolute top-1.5 left-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-extrabold leading-none text-primary-foreground tabular-nums" dir="ltr">
                        {badges[m.href] > 99 ? "99+" : badges[m.href]}
                      </span>
                    ) : null}
                    <Icon aria-hidden strokeWidth={2} className="size-5" />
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
