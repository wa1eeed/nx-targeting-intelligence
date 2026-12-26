import Link from "next/link";
import { Target, Search, Columns3, Building2, X, CalendarClock, Clock, Megaphone, ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ExportButton } from "@/components/export-button";
import { OpportunityStatusBadge, PriorityBadge, OutreachBadge } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { formatMoney } from "@/lib/utils";
import { listOpportunities } from "@/lib/services/opportunities";
import { Pagination, parsePage } from "@/components/ui/pagination";
import { OPPORTUNITY_STATUSES, OPPORTUNITY_STATUS_LABEL, STAGE_FILTERS, sliceLabel } from "@/lib/metrics";
import { getOpportunityCardCounts } from "@/lib/services/stats";
import { MetricDictionary } from "@/components/metric-dictionary";

const PAGE_SIZE = 50;
import { listCampaigns } from "@/lib/services/campaigns";
import { getCompany } from "@/lib/services/companies";
import { getBriefingBounds, roundForDate } from "@/lib/services/briefings";
import { OpportunityContext } from "@/components/opportunity-context";
import { outreachTiming, followupRecommendation } from "@/lib/outreach";
import { DeleteOpportunity } from "./[id]/opportunity-actions";

export const dynamic = "force-dynamic";

const priorityAccent: Record<string, string> = {
  Urgent: "bg-destructive",
  High: "bg-amber-500",
  Medium: "bg-primary",
  Low: "bg-muted-foreground/40",
};

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string; priority?: string; campaignId?: string; companyId?: string; followupDue?: string; stage?: string; awaiting?: string; sort?: string; page?: string };
}) {
  const page = parsePage(searchParams.page);
  const [{ items, total }, campaigns, company, briefingBounds, cardCounts] = await Promise.all([
    listOpportunities({
      query: searchParams.q,
      status: searchParams.status,
      stage: searchParams.stage,
      awaiting: searchParams.awaiting === "1",
      priority: searchParams.priority,
      campaignId: searchParams.campaignId,
      companyId: searchParams.companyId,
      followupDue: searchParams.followupDue === "1",
      orderBy: (searchParams.sort as any) || "priority",
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    listCampaigns(),
    searchParams.companyId ? getCompany(searchParams.companyId) : Promise.resolve(null),
    getBriefingBounds(),
    getOpportunityCardCounts(),
  ]);

  // Derived summary from the loaded rows.
  const rows = items.map((o) => {
    const timing = outreachTiming((o as any).emails);
    const rec = followupRecommendation({ status: o.status, followupAt: o.followupAt, daysSince: timing.daysSince, awaitingReply: timing.awaitingReply });
    return { o, timing, rec };
  });
  // True counts over ALL opportunities (Wave 4) — never page-row lengths.
  const awaiting = cardCounts.awaiting;
  const dueCount = cardCounts.followupDue;
  const pipelineValue = cardCounts.pipelineOpen;
  const stageLabel = searchParams.stage ? STAGE_FILTERS[searchParams.stage]?.label : null;

  return (
    <div className="animate-in">
      <PageHeader
        icon={<Target className="size-5" />}
        title="فرص البيع"
        description="الفرصة هي مسعى بيع واحد لشركة داخل حملة أو منتج، ولها مرحلتها ومتابعتها. الشركة نفسها وبيانات تواصلها في صفحة الشركات، وشركة واحدة قد يكون لها أكثر من فرصة."
        action={
          <div className="flex items-center gap-2">
            <ExportButton kind="opportunities" />
            <Button asChild variant="outline">
              <Link href="/opportunities/board"><Columns3 className="size-4" />لوحة Pipeline</Link>
            </Button>
          </div>
        }
      />

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        <div className="rounded-2xl border border-border/70 bg-card p-3.5 card-elev">
          <div className="text-2xl font-extrabold tabular-nums">{total}</div>
          <div className="text-xs text-muted-foreground mt-0.5">إجمالي الفرص</div>
        </div>
        <Link href="/opportunities?awaiting=1" className="rounded-2xl border border-border/70 bg-card p-3.5 card-elev card-hover press" title="أُرسل لها بريد ولم يصل رد وارد">
          <div className="text-2xl font-extrabold tabular-nums text-amber-800 dark:text-amber-300">{awaiting}</div>
          <div className="text-xs text-muted-foreground mt-0.5 inline-flex items-center gap-1"><Clock className="size-3" />بانتظار الرد (كل الفرص)</div>
        </Link>
        <Link href="/opportunities?followupDue=1" className="rounded-2xl border border-border/70 bg-card p-3.5 card-elev card-hover press">
          <div className="text-2xl font-extrabold tabular-nums text-primary">{dueCount}</div>
          <div className="text-xs text-muted-foreground mt-0.5 inline-flex items-center gap-1"><CalendarClock className="size-3" />متابعات مستحقة (كل الفرص)</div>
        </Link>
        <Link href="/opportunities?stage=open" className="rounded-2xl border border-border/70 bg-card p-3.5 card-elev card-hover press" title="مجموع القيم التقديرية للفرص غير المحسومة">
          <div className="text-2xl font-extrabold tabular-nums">{Math.round(pipelineValue).toLocaleString("en")}<span className="text-sm font-bold text-muted-foreground"> ر.س</span></div>
          <div className="text-xs text-muted-foreground mt-0.5">pipeline مفتوح تقديري ({cardCounts.openCount} فرصة)</div>
        </Link>
      </div>

      {stageLabel || searchParams.awaiting === "1" ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/5 px-4 py-2.5 text-sm">
          <span>فلتر نشط: <b>{searchParams.awaiting === "1" ? "بانتظار الرد" : stageLabel}</b> — {total} فرصة{sliceLabel(items.length, total) ? ` (${sliceLabel(items.length, total)} في هذه الصفحة)` : ""}</span>
          <Link href="/opportunities" className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:underline">مسح الفلتر<X className="size-3.5" /></Link>
        </div>
      ) : null}

      {company ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/5 px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <Building2 className="size-4 text-primary shrink-0" />
            <span className="text-muted-foreground shrink-0">فرص شركة:</span>
            <Link href={`/targeting/${company.id}`} className="font-semibold truncate hover:text-primary hover:underline">
              {company.nameAr || company.nameEn}
            </Link>
          </div>
          <Link href="/opportunities" className="shrink-0 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            كل الفرص<X className="size-3.5" />
          </Link>
        </div>
      ) : null}

      {/* Filter toolbar */}
      <Card className="mb-5">
        <CardContent className="pt-5 sm:pt-6">
          <form method="get" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end">
            {searchParams.companyId ? <input type="hidden" name="companyId" value={searchParams.companyId} /> : null}
            <div className="relative col-span-2 flex-1 min-w-0 sm:col-span-1 sm:min-w-[200px]">
              <label htmlFor="opp-q" className="mb-1 block text-xs font-semibold">بحث</label>
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input id="opp-q" name="q" defaultValue={searchParams.q} placeholder="ابحث بالاحتياج أو اسم الشركة" className="min-h-11 pr-9" />
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold">الحالة</span>
              <Select name="status" defaultValue={searchParams.status ?? ""} className="min-h-11 w-auto">
                <option value="">كل الحالات</option>
                {OPPORTUNITY_STATUSES.map((v) => <option key={v} value={v}>{OPPORTUNITY_STATUS_LABEL[v]}</option>)}
              </Select>
            </label>
            <label className="block"><span className="mb-1 block text-xs font-semibold">الأولوية</span><Select name="priority" defaultValue={searchParams.priority ?? ""} className="w-full min-w-0 sm:w-auto">
              <option value="">كل الأولويات</option>
              <option value="Urgent">عاجلة</option>
              <option value="High">عالية</option>
              <option value="Medium">متوسطة</option>
              <option value="Low">منخفضة</option>
            </Select></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold">الحملة</span><Select name="campaignId" defaultValue={searchParams.campaignId ?? ""} className="w-full min-w-0 sm:w-auto">
              <option value="">كل الحملات</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold">الترتيب</span><Select name="sort" defaultValue={searchParams.sort ?? "priority"} className="w-full min-w-0 sm:w-auto">
              <option value="priority">الأولوية</option>
              <option value="score">الأعلى تأهيلاً</option>
              <option value="value">الأعلى قيمة</option>
              <option value="recent">الأحدث</option>
            </Select></label>
            <Button type="submit" variant="secondary" className="min-h-11">تطبيق</Button>
            <Button asChild variant="ghost" className="min-h-11"><Link href="/opportunities">مسح كل الفلاتر</Link></Button>
          </form>
        </CardContent>
      </Card>

      {/* Rows */}
      {rows.length ? (
        <div className="space-y-2 stagger">
          {rows.map(({ o, timing, rec }) => (
            <div
              key={o.id}
              className="group relative flex min-h-11 items-center gap-3 overflow-hidden rounded-2xl border border-border/70 bg-card pe-3 ps-4 py-3 card-elev card-hover press focus-within:ring-2 focus-within:ring-primary/40"
            >
              <span className={`absolute inset-y-0 start-0 w-1 ${priorityAccent[o.priority] ?? "bg-border"}`} />
              {/* Stretched primary link: whole card opens the opportunity.
                  Inner interactive elements sit above it (relative z-10). */}
              <Link href={`/opportunities/${o.id}`} aria-label={`فتح الفرصة: ${o.need}`} className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-none" />

              {/* Score ring */}
              <span className="pointer-events-none relative shrink-0">
                <span className="relative flex size-11 items-center justify-center rounded-xl bg-primary/8 text-primary ring-1 ring-primary/15">
                  <span className="text-sm font-extrabold tabular-nums">{o.qualificationScore}</span>
                  <span className="absolute -bottom-1 text-[8px] text-muted-foreground">٪</span>
                </span>
              </span>

              <div className="pointer-events-none relative min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {o.companyId ? (
                    <Link href={`/targeting/${o.companyId}`} className="pointer-events-auto relative z-10 inline-flex min-h-11 items-center text-sm font-bold truncate hover:text-primary hover:underline">{o.company?.nameAr || o.company?.nameEn || "—"}</Link>
                  ) : (
                    <span className="text-sm font-bold truncate">{o.company?.nameAr || o.company?.nameEn || "—"}</span>
                  )}
                  <OutreachBadge company={o.company} emails={(o as any).emails} />
                  {timing.awaitingReply ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ring-amber-500/20">
                      بانتظار الرد · {timing.daysSince}ي
                    </span>
                  ) : null}
                  {rec ? (
                    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${rec.tone === "cold" ? "bg-destructive/12 text-destructive ring-destructive/20" : rec.tone === "due" ? "bg-primary/10 text-primary ring-primary/15" : "bg-amber-500/12 text-amber-800 dark:text-amber-300 ring-amber-500/20"}`}>
                      {rec.label}
                    </span>
                  ) : null}
                </div>
                <span className="pointer-events-none mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                  <Target className="size-3 shrink-0 text-muted-foreground" />
                  <span className="truncate">{o.need}</span>
                  {o.campaign ? <span className="inline-flex items-center gap-0.5 text-muted-foreground truncate">· <Megaphone className="size-3" />{o.campaign.name}</span> : null}
                </span>
                <div className="mt-1.5">
                  <OpportunityContext compact createdAt={o.createdAt} round={roundForDate(o.createdAt, briefingBounds)} source={(o.company as any)?.discoverySource || null} />
                </div>
                {/* Mobile meta: the status + value the desktop cluster shows, so phone rows are complete */}
                <div className="mt-2 flex items-center gap-2 sm:hidden">
                  <OpportunityStatusBadge status={o.status} />
                  <PriorityBadge priority={o.priority} />
                  {o.estimatedValue ? <span className="text-xs font-semibold tabular-nums text-muted-foreground">{formatMoney(o.estimatedValue, o.currency)}</span> : null}
                </div>
              </div>

              {/* Meta cluster */}
              <span className="pointer-events-none hidden sm:flex items-center gap-2.5 shrink-0">
                <PriorityBadge priority={o.priority} />
                <OpportunityStatusBadge status={o.status} />
                <span className="w-24 text-left text-xs tabular-nums text-muted-foreground">
                  {o.estimatedValue ? formatMoney(o.estimatedValue, o.currency) : "—"}
                </span>
                <Timestamp value={o.updatedAt} className="w-20 text-left text-xs text-muted-foreground" />
              </span>

              <span className="pointer-events-none relative flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                <span className="hidden sm:inline">فتح الفرصة</span>
                <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
              </span>
              <span className="relative z-10 shrink-0"><DeleteOpportunity id={o.id} /></span>
            </div>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <EmptyState
              icon={<Target className="size-6" />}
              title="لا توجد فرص مطابقة"
              description="غيّر الفلاتر، أو كلّف Claude بجولة بحث. تذكير: الفرصة مسعى بيع لشركة في حملة، والشركة نفسها في صفحة الشركات."
            />
          </CardContent>
        </Card>
      )}

      <div className="mt-5">
        <MetricDictionary keys={["awaitingReply", "followupDue", "pipeline", "qualifiedActive", "winAll", "winDecided"]} />
      </div>

      <Pagination
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        basePath="/opportunities"
        params={{ q: searchParams.q, status: searchParams.status, priority: searchParams.priority, campaignId: searchParams.campaignId, companyId: searchParams.companyId, followupDue: searchParams.followupDue, stage: searchParams.stage, awaiting: searchParams.awaiting, sort: searchParams.sort }}
      />
    </div>
  );
}
