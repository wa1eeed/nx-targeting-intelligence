import Link from "next/link";
import { Target, Search, Columns3, Building2, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { OpportunityStatusBadge, PriorityBadge, OutreachBadge } from "@/lib/labels";
import { timeAgo } from "@/lib/utils";
import { listOpportunities } from "@/lib/services/opportunities";
import { listCampaigns } from "@/lib/services/campaigns";
import { getCompany } from "@/lib/services/companies";
import { outreachTiming, followupRecommendation } from "@/lib/outreach";
import { DeleteOpportunity } from "./[id]/opportunity-actions";

export const dynamic = "force-dynamic";

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string; priority?: string; campaignId?: string; companyId?: string; followupDue?: string; sort?: string };
}) {
  const [{ items, total }, campaigns, company] = await Promise.all([
    listOpportunities({
      query: searchParams.q,
      status: searchParams.status,
      priority: searchParams.priority,
      campaignId: searchParams.campaignId,
      companyId: searchParams.companyId,
      followupDue: searchParams.followupDue === "1",
      orderBy: (searchParams.sort as any) || "priority",
      take: 100,
    }),
    listCampaigns(),
    searchParams.companyId ? getCompany(searchParams.companyId) : Promise.resolve(null),
  ]);

  return (
    <div>
      <PageHeader
        icon={<Target className="size-5" />}
        title="الفرص"
        description="كل الفرص المؤهّلة في مكان واحد — افرز، صفِّ، وافتح أي فرصة لإدارتها بالتفصيل."
        action={
          <div className="flex items-center gap-2">
            <Link href="/opportunities?followupDue=1" className="text-xs font-medium rounded-full border border-primary/40 text-primary px-3 py-1.5 hover:bg-primary/10 transition-colors">
              متابعات مستحقّة
            </Link>
            <Link href="/opportunities?status=Contacted" className="text-xs font-medium rounded-full border border-amber-500/40 text-amber-600 dark:text-amber-400 px-3 py-1.5 hover:bg-amber-500/10 transition-colors">
              بانتظار الرد
            </Link>
            <Button asChild variant="outline">
              <Link href="/opportunities/board"><Columns3 className="size-4" />لوحة Pipeline</Link>
            </Button>
          </div>
        }
      />

      {company ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <Building2 className="size-4 text-primary shrink-0" />
            <span className="text-muted-foreground shrink-0">فرص شركة:</span>
            <Link href={`/targeting/${company.id}`} className="font-medium truncate hover:text-primary hover:underline">
              {company.nameAr || company.nameEn}
            </Link>
          </div>
          <Link href="/opportunities" className="shrink-0 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            كل الفرص<X className="size-3.5" />
          </Link>
        </div>
      ) : null}

      <Card className="mb-4">
        <CardContent className="pt-4">
          <form method="get" className="flex flex-wrap items-end gap-2">
            {searchParams.companyId ? <input type="hidden" name="companyId" value={searchParams.companyId} /> : null}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input name="q" defaultValue={searchParams.q} placeholder="ابحث بالاحتياج أو اسم الشركة" className="pr-9" />
            </div>
            <Select name="status" defaultValue={searchParams.status ?? ""} className="w-auto">
              <option value="">كل الحالات</option>
              <option value="New">جديدة</option>
              <option value="Qualified">مؤهلة</option>
              <option value="Contacted">تم التواصل</option>
              <option value="Replied">ردّ وارد</option>
              <option value="Won">مكسوبة</option>
              <option value="Lost">خاسرة</option>
              <option value="OnHold">معلقة</option>
            </Select>
            <Select name="priority" defaultValue={searchParams.priority ?? ""} className="w-auto">
              <option value="">كل الأولويات</option>
              <option value="Urgent">عاجلة</option>
              <option value="High">عالية</option>
              <option value="Medium">متوسطة</option>
              <option value="Low">منخفضة</option>
            </Select>
            <Select name="campaignId" defaultValue={searchParams.campaignId ?? ""} className="w-auto">
              <option value="">كل الحملات</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
            <Select name="sort" defaultValue={searchParams.sort ?? "priority"} className="w-auto">
              <option value="priority">الأولوية</option>
              <option value="score">الأعلى تأهيلاً</option>
              <option value="value">الأعلى قيمة</option>
              <option value="recent">الأحدث</option>
            </Select>
            <Button type="submit" variant="secondary">تطبيق</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {items.length ? (
            <div className="divide-y divide-border">
              <div className="hidden md:flex items-center gap-3 px-4 py-2.5 text-[11px] text-muted-foreground font-medium bg-muted/40">
                <span className="flex-1">الفرصة / الشركة</span>
                <span className="w-14 text-center">التأهيل</span>
                <span className="w-20 text-center">الأولوية</span>
                <span className="w-24 text-center">الحالة</span>
                <span className="w-24 text-left">القيمة</span>
                <span className="w-20 text-left">آخر تحديث</span>
                <span className="w-8" />
              </div>
              {items.map((o) => {
                const timing = outreachTiming((o as any).emails);
                const rec = followupRecommendation({ status: o.status, followupAt: o.followupAt, daysSince: timing.daysSince, awaitingReply: timing.awaitingReply });
                return (
                <div key={o.id} className="flex items-center gap-3 px-4 py-3 hover:bg-accent transition-colors">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="flex-1 min-w-0">
                      <Link href={`/opportunities/${o.id}`} className="block">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium truncate">{o.need}</span>
                          <span className="shrink-0"><OutreachBadge company={o.company} emails={(o as any).emails} /></span>
                          {timing.awaitingReply ? (
                            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-[11px]">
                              بانتظار الرد · {timing.daysSince}ي
                            </span>
                          ) : null}
                          {rec ? (
                            <span className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${rec.tone === "cold" ? "bg-destructive/15 text-destructive" : rec.tone === "due" ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>
                              {rec.label}
                            </span>
                          ) : null}
                        </div>
                      </Link>
                      <div className="text-xs text-muted-foreground truncate flex items-center gap-1">
                        <Building2 className="size-3 shrink-0 text-muted-foreground/70" />
                        {o.companyId ? (
                          <Link href={`/targeting/${o.companyId}`} className="hover:text-primary hover:underline truncate">{o.company?.nameAr || o.company?.nameEn || "—"}</Link>
                        ) : (
                          <span className="truncate">{o.company?.nameAr || o.company?.nameEn || "—"}</span>
                        )}
                        {o.campaign ? <span className="text-muted-foreground/70 truncate">· {o.campaign.name}</span> : null}
                      </div>
                    </div>
                    <Link href={`/opportunities/${o.id}`} className="flex items-center gap-3">
                      <span className="w-14 text-center text-sm tabular-nums">{o.qualificationScore}٪</span>
                      <span className="hidden sm:flex w-20 justify-center"><PriorityBadge priority={o.priority} /></span>
                      <span className="w-24 flex justify-center"><OpportunityStatusBadge status={o.status} /></span>
                      <span className="hidden sm:block w-24 text-left text-xs tabular-nums text-muted-foreground">
                        {o.estimatedValue ? `${o.estimatedValue.toLocaleString("en")} ${o.currency || ""}` : "—"}
                      </span>
                      <span className="hidden sm:block w-20 text-left text-[11px] text-muted-foreground" title={new Date(o.updatedAt).toISOString()}>
                        {timeAgo(o.updatedAt)}
                      </span>
                    </Link>
                  </div>
                  <DeleteOpportunity id={o.id} />
                </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6">
              <EmptyState
                icon={<Target className="size-6" />}
                title="لا توجد فرص مطابقة"
                description="غيّر الفلاتر، أو كلّف Claude بجولة بحث لتسجيل فرص مؤهلة."
              />
            </div>
          )}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground mt-3">{total} فرصة</p>
    </div>
  );
}
