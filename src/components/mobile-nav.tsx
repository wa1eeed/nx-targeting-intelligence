"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Menu,
  X,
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
  Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const primaryNav = [
  { href: "/", label: "مركز القيادة", icon: LayoutDashboard },
  { href: "/targeting", label: "الشركات", icon: Crosshair },
  { href: "/opportunities", label: "الفرص", icon: Target },
  { href: "/campaigns", label: "الحملات", icon: Megaphone },
  { href: "/messages", label: "المراسلات", icon: Mail },
  { href: "/social", label: "TikTok", icon: Share2 },
  { href: "/landing-pages", label: "صفحات الهبوط", icon: Globe },
  { href: "/settings", label: "الإعدادات والمعرفة", icon: Settings },
];
const secondaryNav = [
  { href: "/followups", label: "المتابعات والجدولة", icon: CalendarClock },
  { href: "/insights", label: "التحليلات والقمع", icon: BarChart3 },
  { href: "/tasks", label: "سجلّ Claude والمهام", icon: ListChecks },
];
const nav = [...primaryNav, ...secondaryNav];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="القائمة">
          <Menu />
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm md:hidden" />
        <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] bg-card border-l border-border p-4 shadow-xl md:hidden focus:outline-none">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl grad-bg text-white shadow-card">
                <Radar className="size-5" />
              </div>
              <div className="leading-tight">
                <div className="text-sm font-bold">NX Targeting</div>
                <div className="text-[11px] text-muted-foreground">Intelligence</div>
              </div>
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label="إغلاق"><X /></Button>
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Title className="sr-only">القائمة</DialogPrimitive.Title>
          <nav className="space-y-1">
            {nav.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent",
                  )}
                >
                  <Icon className="size-[18px]" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
