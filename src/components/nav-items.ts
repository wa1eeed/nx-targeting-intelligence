import {
  House, Mail, Inbox, CalendarClock, Target, Building2, Megaphone,
  ChartColumn, Globe, ListChecks, Settings, Sparkles,
} from "lucide-react";

/** ONE nav definition — sidebar, bottom nav, and command palette labels
 *  can never drift apart again. Icons (owner verdict 2026-12-29): each
 *  section gets the plainest Lucide glyph for its meaning, all rendered
 *  at one size/weight by the shells (size-5, strokeWidth 2). */
export const NAV_ITEMS = [
  { href: "/", group: "شغل اليوم", label: "الرئيسية", icon: House, primary: true },
  { href: "/messages", group: "شغل اليوم", label: "الرسائل", hint: "اعتمد أو ارفض", icon: Mail, primary: true },
  { href: "/inbox", group: "شغل اليوم", label: "ردود العملاء", hint: "اقرأ الرد وخذ خطوتك", icon: Inbox, primary: true },
  { href: "/followups", group: "شغل اليوم", label: "المتابعة والمواعيد", hint: "وش بيطلع ومتى", icon: CalendarClock, primary: true },
  { href: "/tasks", group: "شغل اليوم", label: "قائمة المهام", hint: "الرقم = مهام تحتاج إجراء: معلقة وفاشلة", icon: ListChecks, primary: false },
  { href: "/instructions", group: "شغل اليوم", label: "تعليمات واردة", hint: "معالج التطوير الذكي — الرقم = تعليمات تنتظر قرارك", icon: Sparkles, primary: false },
  { href: "/targeting", group: "البيع", label: "العملاء المحتملون", hint: "بياناتهم وطرق التواصل", icon: Building2, primary: true },
  { href: "/opportunities", group: "البيع", label: "فرص البيع", hint: "محاولة بيع لكل عميل محتمل", icon: Target, primary: true },
  { href: "/campaigns", group: "البيع", label: "الحملات", icon: Megaphone, primary: true },
  { href: "/insights", group: "النمو والأدوات", label: "الأرقام والنتائج", icon: ChartColumn, primary: false },
  { href: "/landing-pages", group: "النمو والأدوات", label: "صفحات العرض", icon: Globe, primary: false },
  { href: "/settings", group: "النمو والأدوات", label: "الإعدادات", icon: Settings, primary: true },
] as const;

export const isNavActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
