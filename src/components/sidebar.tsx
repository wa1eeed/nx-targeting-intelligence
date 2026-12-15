"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Crosshair,
  Target,
  Filter,
  Megaphone,
  Mail,
  Share2,
  ListChecks,
  Settings,
  Radar,
  CalendarClock,
  BarChart3,
  RotateCcw,
  Inbox,
  Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";

const primaryNav = [
  { href: "/", label: "مركز القيادة", icon: LayoutDashboard },
  { href: "/targeting", label: "الشركات", icon: Crosshair },
  { href: "/opportunities", label: "الفرص", icon: Target },
  { href: "/campaigns", label: "الحملات", icon: Megaphone },
  { href: "/messages", label: "المراسلات", icon: Mail },
  { href: "/inbox", label: "صندوق الوارد", icon: Inbox },
  { href: "/social", label: "TikTok", icon: Share2 },
  { href: "/landing-pages", label: "صفحات الهبوط", icon: Globe },
  { href: "/settings", label: "الإعدادات والمعرفة", icon: Settings },
];
const secondaryNav = [
  { href: "/followups", label: "المتابعات والجدولة", icon: CalendarClock },
  { href: "/insights", label: "التحليلات والقمع", icon: BarChart3 },
  { href: "/tasks", label: "سجلّ Claude والمهام", icon: ListChecks },
];

export function Sidebar({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  const Badge = ({ href }: { href: string }) =>
    badges[href] ? (
      <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-white tabular-nums">
        {badges[href] > 99 ? "99+" : badges[href]}
      </span>
    ) : null;
  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-l border-border/70 glass">
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-border/70">
        <div className="flex size-9 items-center justify-center rounded-xl grad-bg text-white shadow-card ring-1 ring-white/10">
          <Radar className="size-5" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-extrabold tracking-tight">NX Targeting</div>
          <div className="text-[11px] grad-text font-bold">Intelligence</div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {primaryNav.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {active ? <span className="absolute inset-y-1.5 right-0 w-1 rounded-full grad-bg" /> : null}
              <Icon className={cn("size-[18px] transition-transform", !active && "group-hover:scale-110")} />
              {item.label}
              <Badge href={item.href} />
            </Link>
          );
        })}

        <div className="pt-3 mt-2 border-t border-border/70">
          <div className="px-3 pb-1.5 text-[10px] font-medium text-muted-foreground/70">أدوات</div>
          {secondaryNav.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] transition-colors",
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
      <div className="p-4 text-[11px] text-muted-foreground border-t border-border leading-relaxed">
        العقل: Claude Cowork · الذاكرة ومركز القيادة: هذه المنصة
      </div>
    </aside>
  );
}
