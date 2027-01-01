import Link from "next/link";
import { Target, List } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { listOpportunities } from "@/lib/services/opportunities";
import { outreachState } from "@/lib/labels";
import { OPPORTUNITY_STATUSES, sliceLabel } from "@/lib/metrics";
import { Board } from "./board-client";
import { getPipelineForecast } from "@/lib/services/pipeline";
import { getBookingSettings, listBookings } from "@/lib/services/booking";
import { BookingPanel } from "@/components/outreach/booking-panel";

export const dynamic = "force-dynamic";

// All nine statuses from the one status model (Wave 4).

export default async function BoardPage() {
  const [{ items, total }, forecast, bookingSettings, bookings] = await Promise.all([
    listOpportunities({ take: 100, orderBy: "priority" }),
    getPipelineForecast().catch(() => null),
    getBookingSettings("meeting").catch(() => null),
    listBookings({ take: 100 }).catch(() => []),
  ]);

  const grouped: Record<string, any[]> = {};
  for (const s of OPPORTUNITY_STATUSES) grouped[s] = [];
  for (const o of items) {
    const key = (OPPORTUNITY_STATUSES as readonly string[]).includes(o.status) ? o.status : "New";
    grouped[key].push({
      id: o.id,
      need: o.need,
      product: o.product ?? null,
      dealProduct: (o as any).dealProduct ?? null,
      companyName: o.company?.nameAr || o.company?.nameEn || "—",
      companyExtra: o.company?.city || o.company?.sector || null,
      companyId: o.companyId,
      qualificationScore: o.qualificationScore,
      priority: o.priority,
      estimatedValue: o.estimatedValue ?? ((o as any).dealValue ? (o as any).dealValue / 100 : null),
      currency: o.currency,
      outreach: outreachState(o.company, (o as any).emails),
      nextAction: o.nextAction ?? null,
      followupAt: o.followupAt ? new Date(o.followupAt).toISOString() : null,
    });
  }

  return (
    <div>
      <PageHeader
        icon={<Target className="size-5" />}
        title="الفرص حسب المرحلة"
        description={`اسحب الفرصة بين المراحل أو انقلها من قائمة «نقل إلى» في بطاقتها.${sliceLabel(items.length, total) ? ` ${sliceLabel(items.length, total)} فرصة بالأولوية — الباقي في القائمة.` : ""}`}
        action={
          <Button asChild variant="outline">
            <Link href="/opportunities"><List className="size-4" />عرض قائمة</Link>
          </Button>
        }
      />
      <Board initial={grouped} />
      <details className="mt-4 rounded-[22px] border border-border bg-card shadow-sm">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-bold">قيمة الفرص التقديرية وحجوزات الاجتماعات</summary>
        <div className="space-y-4 px-4 pb-4">
        {forecast ? (
          <section aria-label="قيمة الفرص التقديرية" className="rounded-[22px] border border-border bg-card p-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-xl font-extrabold tabular-nums">{forecast.openCount}</div><div className="text-xs text-muted-foreground">فرصة مفتوحة</div></div>
              <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-xl font-extrabold tabular-nums">{forecast.pipelineSar.toLocaleString("en")} ر.س</div><div className="text-xs text-muted-foreground">{forecast.pipelineLabel} ({forecast.coveragePercent}%)</div></div>
              {forecast.showWeighted ? (
                <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-xl font-extrabold tabular-nums text-[#046077]">{forecast.weightedSar.toLocaleString("en")} ر.س</div><div className="text-xs text-muted-foreground">مرجح بمرحلة كل فرصة — للترتيب بس، مو توقع</div></div>
              ) : (
                <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-xl font-extrabold tabular-nums text-muted-foreground">مخفي</div><div className="text-xs text-muted-foreground">المرجح مخفي: تغطية القيم أقل من 50%</div></div>
              )}
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground" role="status">{forecast.note}</p>
            {forecast.byStage.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[34rem] text-sm">
                  <caption className="pb-2 text-start text-xs font-bold text-muted-foreground">من وين جاء الرقم؟ كل مرحلة بقيمتها المدخلة واحتمال مرحلتها الافتراضي ومساهمتها المرجحة (للترتيب، مو توقع)</caption>
                  <thead>
                    <tr className="border-b border-border/70 text-xs text-muted-foreground">
                      <th scope="col" className="py-2 pe-2 text-start font-bold">المرحلة</th>
                      <th scope="col" className="py-2 px-2 text-start font-bold">الفرص</th>
                      <th scope="col" className="py-2 px-2 text-start font-bold">القيمة</th>
                      <th scope="col" className="py-2 px-2 text-start font-bold">احتمال الإغلاق</th>
                      <th scope="col" className="py-2 ps-2 text-start font-bold">المساهمة المرجحة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forecast.byStage.map((r) => (
                      <tr key={r.status} className="border-b border-border/40 last:border-0">
                        <td className="py-2 pe-2 font-bold">{r.label}</td>
                        <td className="py-2 px-2 tabular-nums">{r.count}</td>
                        <td className="py-2 px-2 tabular-nums">{r.valueSar.toLocaleString("en")} ر.س</td>
                        <td className="py-2 px-2 tabular-nums">{r.probabilityPercent}%</td>
                        <td className="py-2 ps-2 font-extrabold tabular-nums text-primary">{r.weightedSar.toLocaleString("en")} ر.س</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 rounded-[22px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-4 py-3 text-sm leading-relaxed">ما فيه قيم تقديرية مدخلة على الفرص المفتوحة — القيمة تظهر أول ما تضيف تقديراً لفرصة من صفحتها، وتبقى ناقصة بقدر ما لم يدخل.</p>
            )}
          </section>
        ) : null}
        {bookingSettings ? (
          <BookingPanel
            settings={{ ...(bookingSettings as any), weeklyHours: (bookingSettings as any).weeklyHours ?? {} }}
            bookings={(bookings as any[]).map((b) => ({ ...b, startsAt: new Date(b.startsAt).toISOString(), endsAt: new Date(b.endsAt).toISOString() }))}
            publicPath={`/booking/${(bookingSettings as any).slug}`}
          />
        ) : null}
        </div>
      </details>
    </div>
  );
}
