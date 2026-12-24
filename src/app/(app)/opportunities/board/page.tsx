import Link from "next/link";
import { Target, List } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { listOpportunities } from "@/lib/services/opportunities";
import { outreachState } from "@/lib/labels";
import { Board } from "./board-client";

export const dynamic = "force-dynamic";

// All nine statuses get a column — Meeting/Quote/OnHold used to be shown
// falsely as "جديدة".
const STATUSES = ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote", "Won", "Lost", "OnHold"];

export default async function BoardPage() {
  const { items } = await listOpportunities({ take: 100, orderBy: "priority" });

  const grouped: Record<string, any[]> = {};
  for (const s of STATUSES) grouped[s] = [];
  for (const o of items) {
    const key = STATUSES.includes(o.status) ? o.status : "New";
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
        description="اسحب الفرصة بين المراحل لتحديث حالتها فوراً. كل عمود مرحلة في قمع المبيعات."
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
