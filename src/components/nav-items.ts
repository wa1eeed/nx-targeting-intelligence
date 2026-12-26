import {
  LayoutDashboard, Crosshair, Target, Megaphone, Mail, Inbox, Share2, Globe,
  Settings, CalendarClock, BarChart3, ListChecks,
} from "lucide-react";

/** Wave 6: ONE nav definition — sidebar, bottom nav, and command palette
 *  labels can never drift apart again. */
export const NAV_ITEMS = [
  { href: "/", label: "مركز القيادة", icon: LayoutDashboard, primary: true },
  { href: "/targeting", label: "الشركات", hint: "الكيان وبيانات تواصله", icon: Crosshair, primary: true },
  { href: "/opportunities", label: "فرص البيع", hint: "مسعى بيع لشركة في حملة", icon: Target, primary: true },
  { href: "/campaigns", label: "الحملات", icon: Megaphone, primary: true },
  { href: "/messages", label: "المراسلات", icon: Mail, primary: true },
  { href: "/inbox", label: "صندوق الوارد", icon: Inbox, primary: true },
  { href: "/social", label: "TikTok", icon: Share2, primary: false },
  { href: "/landing-pages", label: "صفحات الهبوط", icon: Globe, primary: false },
  { href: "/followups", label: "المتابعات والجدولة", icon: CalendarClock, primary: false },
  { href: "/insights", label: "التحليلات والقمع", icon: BarChart3, primary: false },
  { href: "/tasks", label: "سجلّ Claude والمهام", icon: ListChecks, primary: false },
  { href: "/settings", label: "الإعدادات والمعرفة", icon: Settings, primary: true },
] as const;

export const isNavActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
