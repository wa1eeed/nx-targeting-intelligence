import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Pencil, Building2, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/stat-card";
import {
  CampaignStatusBadge,
  PriorityBadge,
  OpportunityStatusBadge,
  FitBadge,
  campaignModeLabel,
} from "@/lib/labels";
import { getCampaignDetails } from "@/lib/services/campaigns";
import { CampaignToggle, DeleteCampaign } from "../campaign-actions";

export const dynamic = "force-dynamic";

function Spec({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="py-2">
      <div className="text-xs text-muted-foreground mb-0.5">{label}</div>
      <div className="text-sm leading-relaxed whitespace-pre-wrap">{value}</div>
    </div>
  );
}

export default async function CampaignDetail({ params }: { params: { id: string } }) {
  const c = await getCampaignDetails(params.id);
  if (!c) notFound();

  return (
    <div>
      <Link href="/campaigns" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowRight className="size-4" />
        عودة إلى الحملات
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold">{c.name}</h1>
            <CampaignStatusBadge status={c.status} />
            <PriorityBadge priority={c.priority} />
            <Badge variant="muted">{campaignModeLabel[c.mode]}</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl leading-relaxed">{c.objective}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <CampaignToggle id={c.id} status={c.status} />
          <Button asChild variant="outline">
            <Link href={`/opportunities?campaignId=${c.id}`}><Target className="size-4" />فرص الحملة</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/campaigns/${c.id}/edit`}><Pencil className="size-4" />تعديل</Link>
          </Button>
          <DeleteCampaign id={c.id} />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard label="الشركات" value={c._count.companies} icon={<Building2 className="size-4" />} />
        <StatCard label="الفرص" value={c._count.opportunities} icon={<Target className="size-4" />} tone="primary" />
        <StatCard label="المراسلات" value={c._count.emails} />
        <StatCard label="الحد الأدنى للتأهيل" value={`${c.minQualification}٪`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>التعليمات التي يقرأها Claude</CardTitle></CardHeader>
          <CardContent className="divide-y divide-border/60">
            <Spec label="المنتج/الخدمة" value={c.product} />
            <Spec label="الشركات المستهدفة" value={c.targetDescription} />
            <Spec label="السوق الجغرافي" value={c.geoMarket} />
            <Spec label="معايير الاستهداف" value={c.targetingCriteria} />
            <Spec label="مؤشرات الاحتياج" value={c.needSignals} />
            <Spec label="معايير الاستبعاد" value={c.exclusionCriteria} />
            <Spec label="مصادر البحث المفضلة" value={c.preferredSources} />
            <Spec label="تعليمات إضافية" value={c.extraInstructions} />
          </CardContent>
        </Card>

        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader><CardTitle>الفرص الناتجة (بيانات فعلية)</CardTitle></CardHeader>
            <CardContent>
              {c.opportunities.length ? (
                <div className="divide-y divide-border">
                  {c.opportunities.map((o) => (
                    <Link key={o.id} href={`/targeting/${o.companyId}`} className="flex items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{o.company?.nameAr || o.company?.nameEn}</div>
                        <div className="text-xs text-muted-foreground truncate">{o.need}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-muted-foreground tabular-nums">{o.qualificationScore}٪</span>
                        <PriorityBadge priority={o.priority} />
                        <OpportunityStatusBadge status={o.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  لا توجد فرص بعد. كلّف Claude بمهمة بحث مرتبطة بهذه الحملة لتبدأ النتائج بالظهور.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>الشركات المرتبطة</CardTitle></CardHeader>
            <CardContent>
              {c.companies.length ? (
                <div className="divide-y divide-border">
                  {c.companies.map((co) => (
                    <Link key={co.id} href={`/targeting/${co.id}`} className="flex items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{co.nameAr || co.nameEn}</div>
                        <div className="text-xs text-muted-foreground truncate">{[co.sector, co.city].filter(Boolean).join(" · ")}</div>
                      </div>
                      <FitBadge rating={co.fitRating} />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا توجد شركات مرتبطة بعد.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
