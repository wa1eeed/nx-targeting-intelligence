import {
  LayoutDashboard, Crosshair, Target, Megaphone, Mail, Inbox, Share2, Globe,
  Settings, CalendarClock, BarChart3, ListChecks,
} from "lucide-react";

/** Wave 6: ONE nav definition — sidebar, bottom nav, and command palette
 *  labels can never drift apart again. */
// Information architecture (design system v2, 2026-12-29): three groups only —
// «شغل اليوم» decisions first, «البيع» entities, «النمو والأدوات» growth/settings.
// One definition feeds sidebar, bottom nav and command palette.
export const NAV_ITEMS = [
  { href: "/", group: "شغل اليوم", label: "الرئيسية", icon: LayoutDashboard, primary: true },
  { href: "/messages", group: "شغل اليوم", label: "الرسائل", hint: "اعتمد أو ارفض", icon: Mail, primary: true },
  { href: "/inbox", group: "شغل اليوم", label: "ردود العملاء", hint: "اقرأ الرد وخذ خطوتك", icon: Inbox, primary: true },
  { href: "/followups", group: "شغل اليوم", label: "المتابعة والمواعيد", hint: "وش بيطلع ومتى", icon: CalendarClock, primary: true },
  { href: "/opportunities", group: "البيع", label: "فرص البيع", hint: "محاولة بيع لكل شركة", icon: Target, primary: true },
  { href: "/targeting", group: "البيع", label: "الشركات", hint: "بياناتها وطرق التواصل", icon: Crosshair, primary: true },
  { href: "/campaigns", group: "البيع", label: "الحملات", icon: Megaphone, primary: true },
  { href: "/insights", group: "النمو والأدوات", label: "الأرقام والنتائج", icon: BarChart3, primary: false },
  { href: "/landing-pages", group: "النمو والأدوات", label: "صفحات العرض", icon: Globe, primary: false },
  { href: "/social", group: "النمو والأدوات", label: "TikTok", icon: Share2, primary: false },
  { href: "/tasks", group: "النمو والأدوات", label: "المهام ووش تنفذ", icon: ListChecks, primary: false },
  { href: "/settings", group: "النمو والأدوات", label: "الإعدادات", icon: Settings, primary: true },
] as const;

export const isNavActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
