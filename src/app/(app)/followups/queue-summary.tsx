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
      label: "إعادة استهداف تحتاج نظرك", reason: "شركات أبدت إشارة أو سكتت طويلاً وتنتظر قرار إعادة",
      next: "افتح إعادة الاستهداف واعتمد أو أجّل كل وحدة",
    },
  ];
  return (
    <section aria-label="أولوية اليوم" className="mb-5 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
      <h2 className="text-base font-extrabold">وش أولويتك اليوم؟</h2>
      {total === 0 ? (
        <div className="mt-3 rounded-xl bg-muted/40 px-4 py-5 text-center">
          <CheckCircle2 className="mx-auto size-6 text-emerald-600" aria-hidden />
          <p className="mt-2 text-sm font-bold">ما فيه شي مستحق ولا منتظر قرارك الحين</p>
          <p className="mx-auto mt-1 max-w-lg text-[13px] leading-relaxed text-muted-foreground">
            الخطوة التالية: الطابور يمتلئ آلياً من الحملات الشغالة ضمن حدودها. إذا تبغى شغلاً جديداً، أضف تكليف بحث من صفحة المهام.
          </p>
          <Link href="/tasks" className="mt-2 inline-flex min-h-11 items-center px-2 text-sm font-bold text-primary hover:underline">
            افتح المهام وأضف تكليفاً
          </Link>
        </div>
      ) : (
        <ol className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {items.map((it, i) => (
            <li key={it.key}>
              <Link href={it.href} scroll={false}
                className={`flex h-full flex-col gap-1 rounded-xl border p-3.5 transition-colors hover:border-primary/40 ${it.count > 0 && i === items.findIndex((x) => x.count > 0) ? "border-primary/40 bg-primary/[0.04]" : "border-border bg-muted/20"}`}>
                <span className="flex items-center gap-2 text-sm font-extrabold">
                  <it.icon className="size-4 text-primary" aria-hidden />
                  {it.label}
                </span>
                <span className="text-[13px] leading-relaxed text-muted-foreground">{it.reason}</span>
                <span className="mt-auto pt-1 text-[13px] font-bold text-primary">
                  {it.count > 0 ? `الخطوة التالية: ${it.next}` : "فارغ الحين — لا إجراء"}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
