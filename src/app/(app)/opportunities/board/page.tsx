import Link from "next/link";
import { Target, List } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { listOpportunities } from "@/lib/services/opportunities";
import { outreachState } from "@/lib/labels";
import { OPPORTUNITY_STATUSES, sliceLabel } from "@/lib/metrics";
import { Board } from "./board-client";
import { weightedForecast } from "@/lib/growth";

export const dynamic = "force-dynamic";

// All nine statuses from the one status model (Wave 4).

export default async function BoardPage() {
  const { items, total } = await listOpportunities({ take: 100, orderBy: "priority" });

  const grouped: Record<string, any[]> = {};
  for (const s of OPPORTUNITY_STATUSES) grouped[s] = [];
  for (const o of items) {
    const key = (OPPORTUNITY_STATUSES as readonly string[]).includes(o.status) ? o.status : "New";
    grouped[key].push({
      id: o.id,
      need: o.need,
      companyName: o.company?.nameAr || o.company?.nameEn || "—",
      companyId: o.companyId,
      qualificationScore: o.qualificationScore,
      priority: o.priority,
      estimatedValue: o.estimatedValue,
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
        description={`اسحب الفرصة بين المراحل أو انقلها من قائمة «نقل إلى» في البطاقة (لمس ولوحة مفاتيح). النقل لرابحة/خاسرة يطلب القيمة/السبب أولاً.${sliceLabel(items.length, total) ? ` ${sliceLabel(items.length, total)} فرصة بالأولوية — الباقي في عرض القائمة.` : ""}`}
        action={
          <Button asChild variant="outline">
            <Link href="/opportunities"><List className="size-4" />عرض قائمة</Link>
          </Button>
        }
      />
      {(() => { const f = weightedForecast(items.map((o: any) => ({ status: o.status, valueSar: o.estimatedValue ?? 0 }))); return (
        <section aria-label="توقع المبيعات" className="mb-4 grid grid-cols-3 gap-2 rounded-2xl border border-border/70 bg-card p-4 card-elev">
          <div><div className="text-xl font-extrabold tabular-nums">{f.openCount}</div><div className="text-xs text-muted-foreground">فرصة مفتوحة معروضة</div></div>
          <div><div className="text-xl font-extrabold tabular-nums">{f.pipelineSar.toLocaleString("en")} ر.س</div><div className="text-xs text-muted-foreground">قيمة الفرص المفتوحة</div></div>
          <div><div className="text-xl font-extrabold tabular-nums text-primary">{f.weightedSar.toLocaleString("en")} ر.س</div><div className="text-xs text-muted-foreground">المتوقع مرجحاً بمرحلة كل فرصة</div></div>
          <p className="col-span-3 text-xs leading-relaxed text-muted-foreground">الترجيح: رد 30%، اجتماع 50%، عرض سعر 70%. أرقام المعروض هنا فقط، وتتحدث مع نقل البطاقات بعد تحديث الصفحة.</p>
        </section> ); })()}
      <Board initial={grouped} />
    </div>
  );
}
