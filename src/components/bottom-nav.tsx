"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  LayoutDashboard, Crosshair, Target, Mail, MoreHorizontal, Megaphone, Music2,
  CalendarClock, BarChart3, ListChecks, Settings, X, Inbox, Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "الرئيسية", icon: LayoutDashboard, exact: true },
  { href: "/targeting", label: "الشركات", icon: Crosshair },
  { href: "/opportunities", label: "الفرص", icon: Target },
  { href: "/messages", label: "المراسلات", icon: Mail },
];

const MORE = [
  { href: "/inbox", label: "صندوق الوارد", icon: Inbox },
  { href: "/campaigns", label: "الحملات", icon: Megaphone },
  { href: "/social", label: "TikTok", icon: Music2 },
  { href: "/landing-pages", label: "صفحات الهبوط", icon: Globe },
  { href: "/followups", label: "المتابعات والجدولة", icon: CalendarClock },
  { href: "/insights", label: "التحليلات والقمع", icon: BarChart3 },
  { href: "/tasks", label: "سجلّ Claude والمهام", icon: ListChecks },
  { href: "/settings", label: "الإعدادات والمعرفة", icon: Settings },
];

const isActive = (pathname: string, href: string, exact?: boolean) =>
  exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");

/** App-style bottom tab bar for mobile; a "More" sheet holds the rest. */
export function BottomNav({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const moreActive = MORE.some((m) => isActive(pathname, m.href));
  const moreHasBadge = MORE.some((m) => badges[m.href]);

  return (
    <>
      <nav
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border/70 glass"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-5 h-16">
          {TABS.map((t) => {
            const active = isActive(pathname, t.href, t.exact);
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors relative",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {active ? <span className="absolute top-0 h-0.5 w-8 rounded-full grad-bg" /> : null}
                <span className="relative">
                  <Icon className={cn("size-5 transition-transform", active && "scale-110")} />
                  {badges[t.href] ? (
                    <span className="absolute -top-1.5 -left-2 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-white tabular-nums ring-2 ring-background">
                      {badges[t.href] > 99 ? "99+" : badges[t.href]}
                    </span>
                  ) : null}
                </span>
                {t.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={cn("flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium", moreActive ? "text-primary" : "text-muted-foreground")}
          >
            <span className="relative">
              <MoreHorizontal className="size-5" />
              {moreHasBadge ? <span className="absolute -top-1 -left-1 size-2 rounded-full bg-primary ring-2 ring-background" /> : null}
            </span>
            المزيد
          </button>
        </div>
      </nav>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="md:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content
            className="md:hidden fixed inset-x-0 bottom-0 z-50 rounded-t-3xl border-t border-border/70 bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom focus:outline-none"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="flex items-center justify-between mb-2">
              <Dialog.Title className="text-sm font-bold">كل الأقسام</Dialog.Title>
              <Dialog.Close className="text-muted-foreground"><X className="size-5" /></Dialog.Close>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {MORE.map((m) => {
                const active = isActive(pathname, m.href);
                const Icon = m.icon;
                return (
                  <Link
                    key={m.href}
                    href={m.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center text-[11px] font-medium transition-colors",
                      active ? "border-primary/40 bg-primary/10 text-primary" : "border-border/70 text-muted-foreground hover:bg-accent",
                    )}
                  >
                    {badges[m.href] ? (
                      <span className="absolute top-1.5 left-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-white tabular-nums">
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
