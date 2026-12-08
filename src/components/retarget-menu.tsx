"use client";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { RotateCcw, ChevronDown, Sparkles, FileText, Zap, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  retargetViaClaudeAction,
  retargetViaTemplateAction,
  retargetViaJourneyAction,
  scheduleFollowupAction,
} from "@/lib/actions/opportunities";

const content =
  "z-50 min-w-[260px] rounded-xl border border-border/70 bg-card p-1.5 shadow-pop animate-in data-[state=open]:fade-in-0";
const item =
  "flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-right text-sm transition-colors hover:bg-accent focus:bg-accent focus:outline-none";

function FormItem({
  action,
  id,
  extra,
  icon,
  title,
  hint,
}: {
  action: (fd: FormData) => void | Promise<void>;
  id: string;
  extra?: Record<string, string | number>;
  icon: React.ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {extra
        ? Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />)
        : null}
      <button type="submit" className={item}>
        <span className="mt-0.5 text-primary shrink-0">{icon}</span>
        <span className="min-w-0">
          <span className="block font-medium">{title}</span>
          {hint ? <span className="block text-[11px] text-muted-foreground leading-snug">{hint}</span> : null}
        </span>
      </button>
    </form>
  );
}

/** Quick re-target menu: three concrete, one-click ways to re-engage a lead. */
export function RetargetMenu({ id, hasJourney }: { id: string; hasJourney?: boolean }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button size="sm">
          <RotateCcw className="size-4" />
          إعادة الاستهداف
          <ChevronDown className="size-3.5 opacity-70" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={content}>
          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground">اختر طريقة إعادة التفاعل</div>
          <FormItem
            action={retargetViaClaudeAction}
            id={id}
            icon={<Sparkles className="size-4" />}
            title="صياغة بواسطة Claude"
            hint="يكتب رسالة مخصّصة حسب سياق الشركة، تظهر كمسودة للمراجعة."
          />
          <FormItem
            action={retargetViaTemplateAction}
            id={id}
            icon={<FileText className="size-4" />}
            title="قالب متابعة جاهز"
            hint="ينشئ مسودة فوراً من قالب جاهز للمراجعة والإرسال السريع."
          />
          {hasJourney ? (
            <FormItem
              action={retargetViaJourneyAction}
              id={id}
              icon={<Zap className="size-4" />}
              title="إدراج في مسار الحملة"
              hint="يعيد تفعيل المسار الآلي ليتولّى المحرّك الإرسال التلقائي."
            />
          ) : null}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Follow-up menu: pick the interval; a reminder is scheduled for that date. */
export function FollowupMenu({ id }: { id: string }) {
  const options = [
    { days: 1, label: "بعد يوم" },
    { days: 3, label: "بعد ٣ أيام" },
    { days: 7, label: "بعد أسبوع" },
    { days: 14, label: "بعد أسبوعين" },
  ];
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button size="sm" variant="outline">
          <CalendarClock className="size-4" />
          متابعة
          <ChevronDown className="size-3.5 opacity-70" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={content}>
          <div className="px-2.5 py-1.5 text-[11px] text-muted-foreground leading-snug">
            يضبط تاريخ التذكير، وتظهر الفرصة في «الجدول الزمني» عند استحقاقها.
          </div>
          {options.map((o) => (
            <FormItem
              key={o.days}
              action={scheduleFollowupAction}
              id={id}
              extra={{ days: o.days }}
              icon={<CalendarClock className="size-4" />}
              title={o.label}
            />
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
