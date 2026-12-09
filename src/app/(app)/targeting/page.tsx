import Link from "next/link";
import { Search, Building2, Radar, Globe, Mail, Phone, MessageCircle, Crosshair, Pencil, Trash2, Archive, ArchiveRestore, Megaphone } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CompletenessBar } from "@/components/ui/completeness-bar";
import { FitBadge } from "@/lib/labels";
import { QualificationBar } from "@/components/qualification-bar";
import { cn, formatDate } from "@/lib/utils";
import { EditCompany } from "./[id]/edit-company";
import { DeleteCompany } from "./[id]/delete-company";
import { archiveCompanyAction } from "@/lib/actions/companies";

function ChannelDots({ c }: { c: any }) {
  const items = [
    { on: !!c.website, icon: Globe, label: "موقع" },
    { on: !!(c.email || c.salesEmail), icon: Mail, label: "بريد" },
    { on: !!(c.phone || c.mobile), icon: Phone, label: "هاتف" },
    { on: !!c.whatsapp, icon: MessageCircle, label: "واتساب" },
  ];
  return (
    <div className="flex items-center gap-1.5">
      {items.map((it, i) => {
        const Icon = it.icon;
        return (
          <span key={i} title={it.label} className={it.on ? "text-primary" : "text-muted-foreground/30"}>
            <Icon className="size-3.5" />
          </span>
        );
      })}
    </div>
  );
}
import { searchCompanies, getCompanyFacets, type CompanyBucket } from "@/lib/services/companies";
import { getActivityFeed } from "@/lib/services/stats";
import { AddCompany } from "./add-company";

export const dynamic = "force-dynamic";

const BUCKETS: { key: CompanyBucket; label: string }[] = [
  { key: "active", label: "الكل" },
  { key: "qualified", label: "مؤهلة" },
  { key: "archived", label: "مؤرشفة" },
];

export default async function TargetingPage({
  searchParams,
}: {
  searchParams: { q?: string; fit?: string; order?: string; bucket?: string; sector?: string; city?: string };
}) {
  const bucket: CompanyBucket = (["active", "qualified", "archived"].includes(searchParams.bucket || "")
    ? searchParams.bucket
    : "active") as CompanyBucket;

  const [{ items, total }, facets, feed] = await Promise.all([
    searchCompanies({
      query: searchParams.q,
      fitRating: searchParams.fit,
      sector: searchParams.sector,
      city: searchParams.city,
      bucket,
      orderBy: (searchParams.order as any) || "recent",
      take: 50,
    }),
    getCompanyFacets(),
    getActivityFeed(10),
  ]);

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
        description="دليل الشركات التي اكتشفها Claude وقيّم ملاءمتها. افتح أي شركة لرؤية فرصها ومؤشرات احتياجها وقنوات التواصل معها."
        action={<AddCompany />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          {/* Bucket tabs */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-border/70 bg-card/60 p-1 card-elev">
            {BUCKETS.map((b) => {
              const active = bucket === b.key;
              const count = facets.counts[b.key];
              return (
                <Link
                  key={b.key}
                  href={bucketHref(b.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {b.label}
                  <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", active ? "bg-primary/15" : "bg-muted")}>{count}</span>
                </Link>
              );
            })}
          </div>

          <form method="get" className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-card/60 p-2 card-elev">
            {bucket !== "active" ? <input type="hidden" name="bucket" value={bucket} /> : null}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input name="q" defaultValue={searchParams.q} placeholder="ابحث بالاسم أو النطاق أو القطاع أو المدينة" className="pr-9 border-transparent bg-transparent focus:bg-background" />
            </div>
            <Select name="sector" defaultValue={searchParams.sector ?? ""} className="w-auto">
              <option value="">كل القطاعات</option>
              {facets.sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select name="city" defaultValue={searchParams.city ?? ""} className="w-auto">
              <option value="">كل المدن</option>
              {facets.cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select name="fit" defaultValue={searchParams.fit ?? ""} className="w-auto">
              <option value="">كل الملاءمات</option>
              <option value="High">ملاءمة عالية</option>
              <option value="Medium">ملاءمة متوسطة</option>
              <option value="Low">ملاءمة منخفضة</option>
              <option value="Unknown">غير محددة</option>
            </Select>
            <Select name="order" defaultValue={searchParams.order ?? "recent"} className="w-auto">
              <option value="recent">الأحدث</option>
              <option value="fit">الأعلى ملاءمة</option>
              <option value="completeness">الأنقص بياناتٍ</option>
            </Select>
            <Button type="submit" variant="secondary">تطبيق</Button>
          </form>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                الشركات
              </CardTitle>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">{total}</span>
            </CardHeader>
            <CardContent>
              {items.length ? (
                <div className="space-y-1.5">
                  {items.map((c) => {
                    const name = c.nameAr || c.nameEn || "—";
                    return (
                    <div key={c.id} className="animate-in flex items-center gap-3 rounded-xl border border-transparent p-2.5 hover:border-border/70 hover:bg-accent/40 transition-all group">
                      <Link href={`/targeting/${c.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold text-sm ring-1 ring-primary/10">
                          {String(name).trim().charAt(0) || "؟"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{name}</div>
                          <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {[c.sector, c.city, c.country].filter(Boolean).join(" · ") || "—"}
                          </div>
                          {(c.campaigns?.length || c.discoverySource) ? (
                            <div className="text-[11px] text-muted-foreground/90 truncate mt-0.5 flex items-center gap-1">
                              <Megaphone className="size-3 shrink-0 opacity-70" />
                              <span className="truncate">
                                {c.campaigns?.length ? c.campaigns.map((cm: any) => cm.name).join("، ") : c.discoverySource}
                              </span>
                            </div>
                          ) : null}
                          <div className="mt-1.5 md:hidden"><ChannelDots c={c} /></div>
                        </div>
                        <div className="hidden md:block w-20"><CompletenessBar value={c.dataCompleteness} /></div>
                        <span className="hidden md:inline-flex"><ChannelDots c={c} /></span>
                        <span className="hidden sm:inline text-[11px] text-muted-foreground w-14 text-left tabular-nums">{c._count.opportunities} فرصة</span>
                        <span className="hidden lg:inline-flex"><QualificationBar compact fitScore={c.fitScore} qualification={(c as any).qualification} hasOpportunity={c._count.opportunities > 0} /></span>
                        <FitBadge rating={c.fitRating} />
                      </Link>
                      <div className="flex items-center shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <form action={archiveCompanyAction}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="archived" value={bucket === "archived" ? "false" : "true"} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-foreground"
                            aria-label={bucket === "archived" ? "استعادة" : "أرشفة"}
                            title={bucket === "archived" ? "إعادة للنشاط" : "أرشفة"}
                          >
                            {bucket === "archived" ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
                          </Button>
                        </form>
                        <EditCompany company={c} trigger={<Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label="تعديل"><Pencil className="size-3.5" /></Button>} />
                        <DeleteCompany id={c.id} trigger={<Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label="حذف"><Trash2 className="size-3.5" /></Button>} />
                      </div>
                    </div>
                  );})}
                </div>
              ) : (
                <EmptyState
                  icon={<Building2 className="size-6" />}
                  title="لا توجد شركات بعد"
                  description="أنشئ حملة ثم كلّف Claude بالبحث، أو أضف شركة يدوياً من زر الإضافة أعلاه."
                />
              )}
            </CardContent>
          </Card>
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
                        <div className="text-[11px] text-muted-foreground">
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
