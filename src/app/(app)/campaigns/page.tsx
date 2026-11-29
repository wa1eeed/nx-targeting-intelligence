import Link from "next/link";
import { Plus, Megaphone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/page-header";
import { CampaignStatusBadge, PriorityBadge, campaignModeLabel } from "@/lib/labels";
import { listCampaigns } from "@/lib/services/campaigns";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  const campaigns = await listCampaigns();
  return (
    <div>
      <PageHeader
        icon={<Megaphone className="size-5" />}
        title="حملات الاستهداف"
        description="الحملة مجموعة تعليمات وأهداف يقرأها Claude في كل تشغيل. حدّد ما تريد بيعه ومن تريد استهدافه، وسيتولى Claude البحث والتحليل وفق هذه المعايير."
        action={
          <Button asChild>
            <Link href="/campaigns/new"><Plus className="size-4" />حملة جديدة</Link>
          </Button>
        }
      />
      {campaigns.length ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {campaigns.map((c) => (
            <Link key={c.id} href={`/campaigns/${c.id}`}>
              <Card className="h-full hover:border-primary/50 transition-colors overflow-hidden">
                <div className={`h-1 ${c.status === "Active" ? "bg-gradient-to-l from-primary/70 to-primary/10" : "bg-muted"}`} />
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-semibold leading-tight">{c.name}</h3>
                    <CampaignStatusBadge status={c.status} />
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed min-h-[2.5rem]">
                    {c.objective || "—"}
                  </p>
                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    <PriorityBadge priority={c.priority} />
                    <span className="text-[11px] text-muted-foreground">{campaignModeLabel[c.mode]}</span>
                  </div>
                  <div className="flex items-center gap-4 mt-3 pt-3 border-t border-border text-xs text-muted-foreground">
                    <span>{c._count.companies} شركة</span>
                    <span>{c._count.opportunities} فرصة</span>
                    <span>{c._count.emails} رسالة</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Megaphone className="size-6" />}
          title="لا توجد حملات بعد"
          description="أنشئ أول حملة لتحدد لـ Claude ما تريد بيعه ومن تريد استهدافه."
          action={
            <Button asChild>
              <Link href="/campaigns/new"><Plus className="size-4" />حملة جديدة</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
