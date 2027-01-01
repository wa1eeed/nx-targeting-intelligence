import Link from "next/link";
import { displayNextAction } from "@/lib/reply-stopped";
import { Target, Search, Columns3, Building2, X } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ExportButton } from "@/components/export-button";
import { listOpportunities } from "@/lib/services/opportunities";
import { Pagination, parsePage } from "@/components/ui/pagination";
import { OPPORTUNITY_STATUSES, OPPORTUNITY_STATUS_LABEL, STAGE_FILTERS, sliceLabel } from "@/lib/metrics";
import { getOpportunityCardCounts } from "@/lib/services/stats";
import { MetricDictionary } from "@/components/metric-dictionary";
import { listCampaigns } from "@/lib/services/campaigns";
import { getCompany } from "@/lib/services/companies";
import { outreachTiming, followupRecommendation } from "@/lib/outreach";
import { formatDate } from "@/lib/utils";
import { OpportunityCard } from "./opportunity-card";
import { AutoFilterForm } from "@/components/auto-filter-form";
import { DeleteOpportunity } from "./[id]/opportunity-actions";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

/**
 * فرص البيع — one job: pick the opportunity to work on next.
 * Card = opportunity (short name, stage, value, next step); company is
 * context. One KPI strip, one compact filter toolbar, nothing repeated.
 */
export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string; priority?: string; campaignId?: string; companyId?: string; followupDue?: string; stage?: string; awaiting?: string; sort?: string; archived?: string; page?: string };
}) {
  const page = parsePage(searchParams.page);
  const [{ items, total }, campaigns, company, cardCounts] = await Promise.all([
    listOpportunities({
      query: searchParams.q,
      status: searchParams.status,
      stage: searchParams.stage,
      awaiting: searchParams.awaiting === "1",
      priority: searchParams.priority,
      campaignId: searchParams.campaignId,
      companyId: searchParams.companyId,
      followupDue: searchParams.followupDue === "1",
      includeArchived: searchParams.archived === "1",
      orderBy: (searchParams.sort as any) || "priority",
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    listCampaigns(),
    searchParams.companyId ? getCompany(searchParams.companyId) : Promise.resolve(null),
    getOpportunityCardCounts(),
  ]);

  const rows = items.map((o) => {
    const timing = outreachTiming((o as any).emails);
    const rec = followupRecommendation({ status: o.status, followupAt: o.followupAt, daysSince: timing.daysSince, awaitingReply: timing.awaitingReply });
    return { o, timing, rec };
  });
  const stageLabel = searchParams.stage ? STAGE_FILTERS[searchParams.stage]?.label : null;
  const hasFilter = Boolean(
    searchParams.q || searchParams.status || searchParams.priority || searchParams.campaignId ||
    searchParams.companyId || searchParams.stage || searchParams.awaiting || searchParams.followupDue,
  );
  const activeSlice = searchParams.awaiting === "1" ? "بانتظار الرد" : searchParams.followupDue === "1" ? "متابعات مستحقة" : stageLabel;

  const kpis = [
    { label: hasFilter ? "نتائج الفلتر" : "إجمالي الفرص", value: total, href: undefined as string | undefined },
    { label: "بانتظار الرد", value: cardCounts.awaiting, href: "/opportunities?awaiting=1" },
    { label: "متابعات مستحقة", value: cardCounts.followupDue, href: "/opportunities?followupDue=1" },
    {
      label: `قيمة الفرص المفتوحة (${cardCounts.openCount})`,
      value: `${Math.round(cardCounts.pipelineOpen).toLocaleString("en")} ر.س`,
      href: "/opportunities?stage=open",
    },
  ];

  return (
    <div className="animate-in">
      <PageHeader
        icon={<Target className="size-5" />}
        title="فرص البيع"
        description="كل فرصة محاولة بيع لعميل محتمل واحد، والعميل المحتمل الواحد ممكن يكون عنده أكثر من فرصة."
        action={
          <div className="flex items-center gap-2">
            <ExportButton kind="opportunities" />
            <Button asChild variant="outline">
              <Link href="/opportunities/board"><Columns3 className="size-4" />حسب المرحلة</Link>
            </Button>
          </div>
        }
      />

      {/* One KPI strip; the three actionable numbers are filters */}
      <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-[22px] border border-border bg-border shadow-sm sm:grid-cols-4">
        {kpis.map((k) => {
          const body = (
            <>
              <div className="num text-xl font-extrabold tabular-nums text-[#046077]">{k.value}</div>
              <div className="mt-0.5 text-[13px] text-muted-foreground">{k.label}</div>
            </>
          );
          return k.href ? (
            <Link key={k.label} href={k.href} className="bg-card bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-4 py-3.5 transition-colors hover:bg-[#046077]/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50">
              {body}
            </Link>
          ) : (
            <div key={k.label} className="bg-card bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-4 py-3.5">{body}</div>
          );
        })}
      </div>

      {activeSlice || company ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-primary/25 bg-gradient-to-l from-[#046077]/[0.08] to-transparent px-4 py-2 text-sm">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {company ? (
              <>
                <Building2 className="size-4 shrink-0 text-primary" />
                فرص عميل محتمل:
                <Link href={`/targeting/${company.id}`} className="truncate font-bold hover:text-primary hover:underline">
                  {company.nameAr || company.nameEn}
                </Link>
              </>
            ) : (
              <>تعرض: <b>{activeSlice}</b></>
            )}
            <span className="text-muted-foreground">
              · {total} فرصة{sliceLabel(items.length, total) ? ` (${sliceLabel(items.length, total)})` : ""}
            </span>
          </span>
          <Link href="/opportunities" className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline">
            كل الفرص<X className="size-4" />
          </Link>
        </div>
      ) : null}

      {/* Compact filter toolbar — one row, labels are aria-only */}
      <AutoFilterForm className="mb-4 flex flex-wrap items-center gap-2 rounded-[22px] border border-border bg-card p-3 shadow-sm">
        {searchParams.companyId ? <input type="hidden" name="companyId" value={searchParams.companyId} /> : null}
        {searchParams.stage ? <input type="hidden" name="stage" value={searchParams.stage} /> : null}
        {searchParams.awaiting ? <input type="hidden" name="awaiting" value={searchParams.awaiting} /> : null}
        {searchParams.followupDue ? <input type="hidden" name="followupDue" value={searchParams.followupDue} /> : null}
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={searchParams.q} placeholder="ابحث بالاحتياج أو اسم العميل المحتمل" aria-label="بحث" className="min-h-11 pr-9" />
        </div>
        <Select name="status" defaultValue={searchParams.status ?? ""} aria-label="الحالة" className="min-h-11 w-40 max-w-full shrink-0 truncate">
          <option value="">كل الحالات</option>
          {OPPORTUNITY_STATUSES.map((v) => <option key={v} value={v}>{OPPORTUNITY_STATUS_LABEL[v]}</option>)}
        </Select>
        <Select name="priority" defaultValue={searchParams.priority ?? ""} aria-label="الأولوية" className="min-h-11 w-40 max-w-full shrink-0 truncate">
          <option value="">كل الأولويات</option>
          <option value="Urgent">عاجلة</option>
          <option value="High">عالية</option>
          <option value="Medium">متوسطة</option>
          <option value="Low">منخفضة</option>
        </Select>
        <Select name="campaignId" defaultValue={searchParams.campaignId ?? ""} aria-label="الحملة" className="min-h-11 w-44 max-w-full shrink-0 truncate">
          <option value="">كل الحملات</option>
          {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <label className="flex min-h-11 items-center gap-2 px-1 text-sm font-semibold">
          <input type="checkbox" name="archived" value="1" defaultChecked={searchParams.archived === "1"} className="size-4" />
          أظهر المؤرشفة والمغلقة
        </label>
        <Select name="sort" defaultValue={searchParams.sort ?? "priority"} aria-label="الترتيب" className="min-h-11 w-40 max-w-full shrink-0 truncate">
          <option value="priority">الأولوية أولاً</option>
          <option value="score">الأعلى تأهيلاً</option>
          <option value="value">الأعلى قيمة</option>
          <option value="recent">الأحدث</option>
        </Select>
        {hasFilter ? (
          <Button asChild variant="ghost" className="min-h-11"><Link href="/opportunities">مسح الفلاتر</Link></Button>
        ) : null}
      </AutoFilterForm>

      {rows.length ? (
        <div className="space-y-2">
          {rows.map(({ o, timing, rec }) => (
            <OpportunityCard
              key={o.id}
              o={o as any}
              nextStep={
                o.nextAction
                  ? <>{o.followupAt ? <span className="font-bold">{formatDate(o.followupAt)}</span> : null}{o.followupAt ? " — " : ""}{displayNextAction(o.nextAction)}</>
                  : rec
                    ? rec.label
                    : timing.awaitingReply
                      ? `بانتظار الرد منذ ${timing.daysSince} يوم`
                      : "ما حددت خطوة جاية"
              }
              actions={<DeleteOpportunity id={o.id} />}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Target className="size-6" />}
          title={hasFilter ? "لا فرص مطابقة" : "لا فرص بعد"}
          description={hasFilter ? "غير البحث أو الفلاتر." : "خلي الذكاء الاصطناعي يدور عملاء محتملين جدد من حملة."}
          action={hasFilter ? (
            <Button asChild variant="outline"><Link href="/opportunities">مسح الفلاتر</Link></Button>
          ) : undefined}
        />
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
