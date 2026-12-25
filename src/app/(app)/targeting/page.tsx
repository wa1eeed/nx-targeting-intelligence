import Link from "next/link";
import { Search, Building2, Radar, Crosshair } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn, formatDate } from "@/lib/utils";
import { searchCompanies, getCompanyFacets, type CompanyBucket } from "@/lib/services/companies";
import { getActivityFeed } from "@/lib/services/stats";
import { listCampaigns } from "@/lib/services/campaigns";
import { AddCompany } from "./add-company";
import { ExportButton } from "@/components/export-button";
import { Pagination, parsePage } from "@/components/ui/pagination";

const PAGE_SIZE = 50;
import { TargetingList } from "./targeting-list";

export const dynamic = "force-dynamic";

const BUCKETS: { key: CompanyBucket; label: string }[] = [
  { key: "active", label: "الكل" },
  { key: "qualified", label: "مؤهلة" },
  { key: "missing", label: "ناقصة التواصل" },
  { key: "archived", label: "مؤرشفة" },
];

export default async function TargetingPage({
  searchParams,
}: {
  searchParams: { q?: string; fit?: string; order?: string; bucket?: string; sector?: string; city?: string; discovered?: string; page?: string };
}) {
  const bucket: CompanyBucket = (["active", "qualified", "archived", "missing"].includes(searchParams.bucket || "")
    ? searchParams.bucket
    : "active") as CompanyBucket;
  const page = parsePage(searchParams.page);

  const [{ items, total }, facets, feed] = await Promise.all([
    searchCompanies({
      query: searchParams.q,
      fitRating: searchParams.fit,
      sector: searchParams.sector,
      city: searchParams.city,
      bucket,
      discoveredToday: searchParams.discovered === "today",
      orderBy: (searchParams.order as any) || "recent",
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    getCompanyFacets(),
    getActivityFeed(10),
  ]);
  const campaignsList = (await listCampaigns()).map((c) => ({ id: c.id, name: c.name }));

  // Preserve the current filters when switching buckets.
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
        title="الشركات"
        description="الشركة هي الكيان نفسه: بياناتها وقنوات تواصلها وتقييم ملاءمتها. الفرصة شيء ثانٍ: مسعى بيع واحد لشركة داخل حملة أو منتج. افتح الشركة لرؤية كل فرصها."
        action={
          <div className="flex items-center gap-2">
            <ExportButton kind="companies" />
            <AddCompany campaigns={campaignsList} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          {/* Bucket tabs */}
          <div className="flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-border/70 bg-card/60 p-1 card-elev">
            {BUCKETS.map((b) => {
              const active = bucket === b.key;
              const count = facets.counts[b.key];
              return (
                <Link scroll={false}
                  key={b.key}
                  href={bucketHref(b.key)}
                  className={cn(
                    "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {b.label}
                  <span className={cn("rounded-full px-1.5 text-xs tabular-nums", active ? "bg-primary/15" : "bg-muted")}>{count}</span>
                </Link>
              );
            })}
          </div>

          <form method="get" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center rounded-2xl border border-border/70 bg-card/60 p-2 card-elev">
            {bucket !== "active" ? <input type="hidden" name="bucket" value={bucket} /> : null}
            <div className="relative col-span-2 flex-1 min-w-0 sm:col-span-1 sm:min-w-[200px]">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input name="q" defaultValue={searchParams.q} placeholder="ابحث بالاسم أو النطاق أو القطاع أو المدينة" className="pr-9 border-transparent bg-transparent focus:bg-background" />
            </div>
            <Select name="sector" defaultValue={searchParams.sector ?? ""} className="w-full min-w-0 sm:w-auto">
              <option value="">كل القطاعات</option>
              {facets.sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select name="city" defaultValue={searchParams.city ?? ""} className="w-full min-w-0 sm:w-auto">
              <option value="">كل المدن</option>
              {facets.cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select name="fit" defaultValue={searchParams.fit ?? ""} className="w-full min-w-0 sm:w-auto">
              <option value="">كل الملاءمات</option>
              <option value="High">ملاءمة عالية</option>
              <option value="Medium">ملاءمة متوسطة</option>
              <option value="Low">ملاءمة منخفضة</option>
              <option value="Unknown">غير محددة</option>
            </Select>
            <Select name="order" defaultValue={searchParams.order ?? "recent"} className="w-full min-w-0 sm:w-auto">
              <option value="recent">الأحدث</option>
              <option value="fit">الأعلى ملاءمة</option>
              <option value="completeness">الأنقص بياناتٍ</option>
            </Select>
            <Button type="submit" variant="secondary">تطبيق</Button>
          </form>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Building2 className="size-5 text-primary" />
                الشركات
              </h2>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">{total}</span>
            </div>
            {bucket === "missing" && items.length ? (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-[13px] leading-relaxed text-amber-700 dark:text-amber-300">
                <Crosshair className="mt-0.5 size-4 shrink-0" />
                <span>هذه الشركات بلا أي قناة تواصل (بريد أو جوال/واتساب) فلا يمكن استهدافها بعد. افتح كل شركة وأضِف جهة اتصال، أو كلّف Claude بإثرائها — ثم تخرج من هذا الطابور تلقائياً.</span>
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
                  params={{ q: searchParams.q, fit: searchParams.fit, sector: searchParams.sector, city: searchParams.city, order: searchParams.order, bucket: searchParams.bucket }}
                />
              </>
            ) : bucket === "missing" ? (
              <EmptyState
                icon={<Crosshair className="size-6" />}
                title="لا توجد شركات ناقصة التواصل"
                description="كل الشركات النشطة لديها قناة تواصل واحدة على الأقل — لا شيء ينتظر الإثراء."
              />
            ) : (
              <EmptyState
                icon={<Building2 className="size-6" />}
                title="لا توجد شركات بعد"
                description="أنشئ حملة ثم كلّف Claude بالبحث، أو أضف شركة يدوياً. الشركة كيان ببيانات تواصله، وفرص البيع لها تظهر داخل صفحتها وفي صفحة الفرص."
              />
            )}
          </div>
        </div>

        {/* Market radar / activity feed */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="relative flex size-2.5">
                  <span className="animate-pulse-ring absolute inline-flex size-full rounded-full bg-primary/60" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
                </span>
                رادار السوق
              </CardTitle>
            </CardHeader>
            <CardContent>
              {feed.length ? (
                <ul className="space-y-3">
                  {feed.map((c) => (
                    <li key={c.id} className="flex items-start gap-2.5">
                      <Radar className="size-4 mt-0.5 text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <Link href={`/targeting/${c.id}`} className="text-sm font-medium truncate hover:text-primary block">
                          {c.nameAr || c.nameEn}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {c.discoverySource || "اكتشاف"} · {formatDate(c.discoveredAt)}
                          {c._count.opportunities ? ` · ${c._count.opportunities} فرصة` : ""}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  ستظهر هنا أحدث الشركات ومؤشرات الاحتياج التي يكتشفها Claude، كتدفق نشاط حي.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
