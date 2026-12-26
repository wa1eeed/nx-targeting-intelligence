import Link from "next/link";
import { CalendarClock, Inbox, Mail } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * One door for outreach (deferred surface merge, done without breaking
 * routes): messages = decision lanes, followups = scheduled execution,
 * inbox = replies. Same strip on all three so the owner never wonders
 * which page owns a message — each tab says what decision lives there.
 */
const TABS = [
  { href: "/messages", key: "messages", label: "المراسلات", hint: "قرارك: اعتماد/رفض", icon: Mail },
  { href: "/followups", key: "followups", label: "المتابعات والجدولة", hint: "المجدول بترتيب التنفيذ", icon: CalendarClock },
  { href: "/inbox", key: "inbox", label: "صندوق الوارد", hint: "ردود العملاء", icon: Inbox },
] as const;

export function OutreachTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="أقسام المراسلات" className="mb-4 flex gap-1 overflow-x-auto no-scrollbar rounded-xl bg-muted/60 p-1">
      {TABS.map((t) => {
        const on = active === t.key;
        const Icon = t.icon;
        return (
          <Link
            key={t.key}
            href={t.href}
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm transition-colors",
              on
                ? "bg-background font-extrabold text-foreground shadow-sm ring-1 ring-border"
                : "font-semibold text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4", on && "text-primary")} aria-hidden="true" />
            {t.label}
            <span className="hidden text-xs font-medium text-muted-foreground md:inline">· {t.hint}</span>
          </Link>
        );
      })}
    </nav>
  );
}
