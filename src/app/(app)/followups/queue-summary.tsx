import Link from "next/link";
import { CalendarClock, CheckCircle2, Layers, RotateCcw } from "lucide-react";

/**
 * «وش أولويتك اليوم» strip (2026-12-29): ordered by what needs the owner
 * first, each with its next step. Counts are used only internally (empty
 * state + highlighting the first non-empty lane) and are NOT displayed —
 * owner rule 2026-12-29: counters live in the sidebar only, no duplicate
 * in-page navigation/counters. All-zero is an explicit empty state that
 * says what happens next, not a blank page.
 */
export function QueueSummary({ queueCount, retargetCount, scheduleDue }: {
  queueCount: number; retargetCount: number; scheduleDue: number;
}) {
  const total = queueCount + retargetCount + scheduleDue;
  const items = [
    {
      key: "schedule", count: scheduleDue, icon: CalendarClock, href: "/followups?tab=schedule",
      label: "مواعيد حان وقتها", reason: "متابعات مستحقة الآن — قرارك فيها يحرّك الصفقة",
      next: "افتح المواعيد وابدأ بالأقدم استحقاقاً",
    },
    {
      key: "queue", count: queueCount, icon: Layers, href: "/followups?tab=queue",
      label: "في طابور الإرسال", reason: "رسائل وخطوات مجدولة بتطلع ضمن حدود ونافذة الحملة",
      next: "راجِع وش بيطلع وتأكد ما فيه شي ما تبيه يطلع",
    },
    {
      key: "retarget", count: retargetCount, icon: RotateCcw, href: "/followups?tab=retarget",
      label: "إعادة استهداف تحتاج نظرك", reason: "عملاء محتملون أبدوا إشارة أو سكتوا طويلاً وينتظرون قرار إعادة",
      next: "افتح إعادة الاستهداف واعتمد أو أجّل كل وحدة",
    },
  ];
  const first = items.find((x) => x.count > 0);
  const rest = items.filter((x) => x !== first && x.count > 0);
  return (
    <section aria-label="أولوية اليوم" className="mb-5 rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.07] to-transparent p-4 shadow-sm sm:p-5">
      {total === 0 || !first ? (
        <div className="flex flex-wrap items-center gap-3">
          <CheckCircle2 className="size-8 shrink-0 text-emerald-600" strokeWidth={1.7} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">ما فيه شي مستحق ولا منتظر قرارك الحين</p>
            <p className="text-[13px] leading-relaxed text-muted-foreground">الطابور يمتلئ آلياً من الحملات الشغالة ضمن حدودها.</p>
          </div>
          <Link href="/tasks" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-[#046077] hover:underline">
            أضف تكليف بحث
          </Link>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <first.icon className="size-8 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold">أولويتك: {first.label}</p>
            <p className="text-[13px] leading-relaxed text-muted-foreground">{first.reason}</p>
          </div>
          <Link href={first.href} scroll={false} className="inline-flex min-h-11 items-center rounded-[16px] bg-gradient-to-l from-[#046077] to-[#0b3556] px-4 text-sm font-bold text-white shadow-sm transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
            {first.next}
          </Link>
          {rest.length ? (
            <p className="w-full text-[13px] text-muted-foreground">
              بعدها:{" "}
              {rest.map((r, i) => (
                <span key={r.key}>
                  {i > 0 ? " · " : ""}
                  <Link href={r.href} scroll={false} className="font-bold text-[#046077] hover:underline">{r.label}</Link>
                </span>
              ))}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
