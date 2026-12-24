import Link from "next/link";
import { Target, List } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { listOpportunities } from "@/lib/services/opportunities";
import { outreachState } from "@/lib/labels";
import { OPPORTUNITY_STATUSES, sliceLabel } from "@/lib/metrics";
import { Board } from "./board-client";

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
    });
  }

  return (
    <div>
      <PageHeader
        icon={<Target className="size-5" />}
        title="لوحة الفرص (Pipeline)"
        description={`اسحب الفرصة بين المراحل أو انقلها من قائمة «نقل إلى» في البطاقة (لمس ولوحة مفاتيح). النقل لمكسوبة/خاسرة يطلب القيمة/السبب أولاً.${sliceLabel(items.length, total) ? ` ${sliceLabel(items.length, total)} فرصة بالأولوية — الباقي في عرض القائمة.` : ""}`}
        action={
          <Button asChild variant="outline">
            <Link href="/opportunities"><List className="size-4" />عرض قائمة</Link>
          </Button>
        }
      />
      <Board initial={grouped} />
    </div>
  );
}
