import Link from "next/link";
import { Search, Building2, Crosshair } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { searchCompanies, getCompanyFacets, type CompanyBucket } from "@/lib/services/companies";
import { listCampaigns } from "@/lib/services/campaigns";
import { AddCompany } from "./add-company";
import { LeadImport } from "./lead-import";
import { ExportButton } from "@/components/export-button";
import { Pagination, parsePage } from "@/components/ui/pagination";
import { TargetingList } from "./targeting-list";
import { AutoFilterForm } from "@/components/auto-filter-form";
import { CitySearchDropdown } from "@/components/ui/city-search-dropdown";
import { canonicalSector } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

const BUCKETS: { key: CompanyBucket; label: string }[] = [
  { key: "active", label: "الكل" },
  { key: "qualified", label: "مؤهلة" },
  { key: "missing", label: "ناقصة التواصل" },
  { key: "archived", label: "مؤرشفة" },
];

/**
 * العملاء المحتملون — one job: find a lead and open it (or bulk-act on several).
 * No duplicate "latest companies" rail, no counters on buckets (sidebar
 * only), one compact filter toolbar, calm unified cards.
 */
export default async function TargetingPage({
  searchParams,
}: {
  searchParams: { q?: string; fit?: string; order?: string; bucket?: string; sector?: string; city?: string; discovered?: string; campaignId?: string; contacted?: string; hasOpp?: string; page?: string };
}) {
  const bucket: CompanyBucket = (["active", "qualified", "archived", "missing"].includes(searchParams.bucket || "")
    ? searchParams.bucket
    : "active") as CompanyBucket;
  const page = parsePage(searchParams.page);

  const [{ items, total }, facets, campaignsList] = await Promise.all([
    searchCompanies({
      query: searchParams.q,
      fitRating: searchParams.fit,
      sector: searchParams.sector,
      city: searchParams.city,
      bucket,
      campaignId: searchParams.campaignId,
      contacted: searchParams.contacted === "yes" || searchParams.contacted === "no" ? searchParams.contacted : undefined,
      hasOpportunity: searchParams.hasOpp === "yes" ? true : searchParams.hasOpp === "no" ? false : undefined,
      discoveredToday: searchParams.discovered === "today",
      orderBy: (searchParams.order as any) || "recent",
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    getCompanyFacets(),
    listCampaigns().then((cs) => cs.map((c) => ({ id: c.id, name: c.name }))),
  ]);

  const hasFilter = Boolean(searchParams.q || searchParams.fit || searchParams.sector || searchParams.city || searchParams.discovered || searchParams.campaignId || searchParams.contacted || searchParams.hasOpp);
  const bucketHref = (b: CompanyBucket) => {
    const p = new URLSearchParams();
    if (b !== "active") p.set("bucket", b);
    if (searchParams.q) p.set("q", searchParams.q);
    if (searchParams.fit) p.set("fit", searchParams.fit);
    if (searchParams.sector) p.set("sector", searchParams.sector);
    if (searchParams.city) p.set("city", searchParams.city);
    if (searchParams.order) p.set("order", searchParams.order);
    const qs = p.toString();
    return qs ? `/targeting?${qs}` : "/targeting";
  };

  return (
    <div>
      <PageHeader
        icon={<Crosshair className="size-5" />}
        title="العملاء المحتملون"
        description="بيانات العملاء المحتملين وطرق التواصل معهم. محاولة البيع لكل عميل محتمل في فرص البيع."
        action={
          <div className="flex items-center gap-2">
            <ExportButton kind="companies" />
            <AddCompany campaigns={campaignsList} />
            <LeadImport />
          </div>
        }
      />

      <nav aria-label="تصنيف العملاء المحتملين" className="mb-4 flex max-w-full items-center gap-2 overflow-x-auto no-scrollbar p-0.5 sm:w-fit">
        {BUCKETS.map((b) => {
          const active = bucket === b.key;
          return (
            <Link
              scroll={false}
              key={b.key}
              href={bucketHref(b.key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-12 shrink-0 items-center rounded-[16px] border px-4 text-sm font-bold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                active ? "border-transparent bg-gradient-to-l from-[#046077] to-[#0b3556] text-white" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              {b.label}
            </Link>
          );
        })}
      </nav>

      <AutoFilterForm className="mb-4 flex flex-wrap items-center gap-2 rounded-[22px] border border-border bg-card p-3 shadow-sm">
        {bucket !== "active" ? <input type="hidden" name="bucket" value={bucket} /> : null}
        {searchParams.discovered ? <input type="hidden" name="discovered" value={searchParams.discovered} /> : null}
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={searchParams.q} placeholder="ابحث بالاسم أو النطاق أو القطاع أو المدينة" aria-label="بحث" className="min-h-11 pr-9" />
        </div>
        <Select name="sector" defaultValue={canonicalSector(searchParams.sector) ?? ""} aria-label="القطاع" className="min-h-11 w-40 max-w-full shrink-0 truncate">
          <option value="">كل القطاعات</option>
          {facets.sectors.map((s) => <option key={s.value} value={s.value}>{s.label} ({s.count})</option>)}
        </Select>
        <CitySearchDropdown name="city" value={searchParams.city ?? ""} options={facets.cities} className="w-40 max-w-full" />
        <details className="group relative" {...((searchParams.fit || searchParams.contacted || searchParams.hasOpp || (searchParams.order && searchParams.order !== "recent")) ? { open: true } : {})}>
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-[16px] border border-input bg-card px-3.5 text-sm font-bold shadow-sm [&::-webkit-details-marker]:hidden">فلاتر إضافية</summary>
          <div className="mt-2 flex flex-wrap items-center gap-2">
        <Select name="fit" defaultValue={searchParams.fit ?? ""} aria-label="الملاءمة" className="min-h-11 w-36 max-w-full shrink-0 truncate">
          <option value="">كل الملاءمات</option>
          <option value="High">ملاءمة عالية</option>
          <option value="Medium">ملاءمة متوسطة</option>
          <option value="Low">ملاءمة منخفضة</option>
          <option value="Unknown">غير محددة</option>
        </Select>
        <Select name="campaignId" defaultValue={searchParams.campaignId ?? ""} aria-label="الحملة" className="min-h-11 w-36 max-w-full shrink-0 truncate">
          <option value="">كل الحملات</option>
          {campaignsList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select name="contacted" defaultValue={searchParams.contacted ?? ""} aria-label="انراسلت قبل" className="min-h-11 w-36 max-w-full shrink-0 truncate">
          <option value="">انراسلت أو لا: الكل</option>
          <option value="yes">انراسلت قبل ({facets.counts.contacted})</option>
          <option value="no">ما انراسلت أبداً ({facets.counts.neverContacted})</option>
        </Select>
        <Select name="hasOpp" defaultValue={searchParams.hasOpp ?? ""} aria-label="عندها فرصة" className="min-h-11 w-36 max-w-full shrink-0 truncate">
          <option value="">الفرص: الكل</option>
          <option value="yes">عندها فرصة ({facets.counts.hasOpportunity})</option>
          <option value="no">ما عندها فرصة</option>
        </Select>
        <Select name="order" defaultValue={searchParams.order ?? "recent"} aria-label="الترتيب" className="min-h-11 w-36 max-w-full shrink-0 truncate">
          <option value="recent">الأحدث</option>
          <option value="fit">الأعلى ملاءمة</option>
          <option value="completeness">الأنقص بيانات</option>
        </Select>
          </div>
        </details>
        {hasFilter ? (
          <Button asChild variant="ghost" className="min-h-11">
            <Link href={bucket === "active" ? "/targeting" : `/targeting?bucket=${bucket}`}>مسح الفلاتر</Link>
          </Button>
        ) : null}
      </AutoFilterForm>

      {bucket === "missing" && items.length ? (
        <div className="mb-4 flex items-start gap-2 rounded-[16px] border border-amber-500/25 bg-gradient-to-l from-amber-500/[0.08] to-transparent px-4 py-3 text-[13px] leading-relaxed text-amber-800 dark:text-amber-300">
          <Crosshair className="mt-0.5 size-4 shrink-0" />
          <span>هالعملاء المحتملون ما عندهم أي قناة تواصل، فما نقدر نستهدفهم للحين. افتح ملف العميل المحتمل وأضف جهة اتصال، أو خلي الذكاء الاصطناعي يكمل بياناته — ويطلع من هنا من نفسه.</span>
        </div>
      ) : null}

      {items.length ? (
        <>
          <TargetingList companies={items} bucket={bucket} campaigns={campaignsList} />
          <Pagination
            total={total}
            page={page}
            pageSize={PAGE_SIZE}
            basePath="/targeting"
            params={{ q: searchParams.q, fit: searchParams.fit, sector: searchParams.sector, city: searchParams.city, order: searchParams.order, bucket: searchParams.bucket, campaignId: searchParams.campaignId, contacted: searchParams.contacted, hasOpp: searchParams.hasOpp }}
          />
        </>
      ) : bucket === "missing" && !hasFilter ? (
        <EmptyState
          icon={<Crosshair className="size-6" />}
          title="كل العملاء المحتملين عندهم طريقة تواصل"
          description="ما فيه عميل محتمل ناقص التواصل الحين."
        />
      ) : hasFilter ? (
        <EmptyState
          icon={<Building2 className="size-6" />}
          title="لا عملاء محتملون مطابقون"
          description="غير البحث أو الفلاتر."
          action={(
            <Button asChild variant="outline">
              <Link href={bucket === "active" ? "/targeting" : `/targeting?bucket=${bucket}`}>مسح الفلاتر</Link>
            </Button>
          )}
        />
      ) : (
        <EmptyState
          icon={<Building2 className="size-6" />}
          title="لا عملاء محتملون بعد"
          description="سو حملة وخلي الذكاء الاصطناعي يبحث، أو أضف عميلاً محتملاً بنفسك."
        />
      )}
    </div>
  );
}
