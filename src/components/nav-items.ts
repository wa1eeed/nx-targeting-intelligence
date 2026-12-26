import {
  LayoutDashboard, Crosshair, Target, Megaphone, Mail, Inbox, Share2, Globe,
  Settings, CalendarClock, BarChart3, ListChecks,
} from "lucide-react";

/** Wave 6: ONE nav definition — sidebar, bottom nav, and command palette
 *  labels can never drift apart again. */
// Order = daily decision flow (owner card/block ordering 2026-12-27):
// command centre, then where decisions/replies/schedule live, then the
// entities behind them, settings last. Tools are secondary.
export const NAV_ITEMS = [
  { href: "/", label: "الرئيسية", icon: LayoutDashboard, primary: true },
  { href: "/messages", label: "الرسائل", hint: "اعتمد أو ارفض", icon: Mail, primary: true },
  { href: "/inbox", label: "ردود العملاء", hint: "ردود العملاء", icon: Inbox, primary: true },
  { href: "/followups", label: "المتابعة والمواعيد", hint: "وش بيطلع ومتى", icon: CalendarClock, primary: true },
  { href: "/opportunities", label: "فرص البيع", hint: "محاولة بيع لكل شركة", icon: Target, primary: true },
  { href: "/targeting", label: "الشركات", hint: "بياناتها وطرق التواصل", icon: Crosshair, primary: true },
  { href: "/campaigns", label: "الحملات", icon: Megaphone, primary: true },
  { href: "/settings", label: "الإعدادات", icon: Settings, primary: true },
  { href: "/social", label: "TikTok", icon: Share2, primary: false },
  { href: "/landing-pages", label: "صفحات العرض", icon: Globe, primary: false },
  { href: "/insights", label: "الأرقام والنتائج", icon: BarChart3, primary: false },
  { href: "/tasks", label: "المهام ووش تنفذ", icon: ListChecks, primary: false },
] as const;

export const isNavActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
