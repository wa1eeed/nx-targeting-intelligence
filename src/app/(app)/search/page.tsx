import Link from "next/link";
import { Search, Building2, Target, ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { FitBadge, OpportunityStatusBadge, PriorityBadge } from "@/lib/labels";
import { searchCompanies } from "@/lib/services/companies";
import { listOpportunities } from "@/lib/services/opportunities";

export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? "").trim();
  const [companies, opps] = q
    ? await Promise.all([
        searchCompanies({ query: q, take: 25 }),
        listOpportunities({ query: q, take: 25 }),
      ])
    : [{ items: [] as any[], total: 0 }, { items: [] as any[], total: 0 }];

  const empty = q && !companies.items.length && !opps.items.length;

  const SearchForm = ({ big }: { big?: boolean }) => (
    <form action="/search" className={big ? "mx-auto max-w-xl" : ""}>
      <div className="group relative">
        <Search className={`absolute right-4 top-1/2 -translate-y-1/2 ${big ? "size-5" : "size-4"} text-muted-foreground pointer-events-none transition-colors group-focus-within:text-primary`} />
        <input
          name="q"
          autoFocus={big}
          defaultValue={q}
          placeholder="ابحث بالاسم أو النطاق أو القطاع أو الاحتياج…"
          className={`w-full rounded-2xl border border-border/70 bg-card pr-11 pl-4 text-sm shadow-sm transition-all placeholder:text-muted-foreground/70 focus:outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10 ${big ? "h-14 text-base" : "h-11"}`}
        />
      </div>
    </form>
  );

  return (
    <div className="animate-in">
      <PageHeader
        icon={<Search className="size-5" />}
        title={q ? `نتائج «${q}»` : "البحث"}
        description="ابحث في الشركات والفرص بالاسم أو النطاق أو القطاع أو الاحتياج."
      />

      {!q ? (
        <div className="rounded-3xl border border-border/70 bg-card card-elev py-16 px-6 text-center">
          <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl grad-bg text-white shadow-card ring-1 ring-white/10">
            <Search className="size-7" />
          </div>
          <h2 className="text-lg font-bold mb-1.5">ابحث في المنصة كاملةً</h2>
          <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">اعثر على أي شركة أو فرصة في ثوانٍ — بالاسم أو النطاق أو القطاع أو الاحتياج.</p>
          <SearchForm big />
        </div>
      ) : empty ? (
        <div className="space-y-5">
          <SearchForm />
          <EmptyState icon={<Search className="size-6" />} title="لا نتائج مطابقة" description="جرّب كلمة أخرى أو جزءاً من الاسم/النطاق." />
        </div>
      ) : (
        <div className="space-y-5">
          <SearchForm />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Building2 className="size-4 text-primary" />الشركات <span className="text-muted-foreground font-normal">({companies.total})</span></CardTitle>
              </CardHeader>
              <CardContent>
                {companies.items.length ? (
                  <div className="space-y-1">
                    {companies.items.map((c: any) => (
                      <Link key={c.id} href={`/targeting/${c.id}`} className="group flex items-center gap-3 py-2 px-2 -mx-2 rounded-xl hover:bg-accent transition-colors">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary ring-1 ring-primary/10"><Building2 className="size-4" /></span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{c.nameAr || c.nameEn}</div>
                          <div className="text-[11px] text-muted-foreground truncate">{[c.sector, c.city].filter(Boolean).join(" · ") || "—"}</div>
                        </div>
                        <FitBadge rating={c.fitRating} />
                        <ArrowLeft className="size-4 text-muted-foreground/30 group-hover:text-primary group-hover:-translate-x-0.5 transition-all shrink-0" />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-2">لا شركات مطابقة.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Target className="size-4 text-primary" />الفرص <span className="text-muted-foreground font-normal">({opps.total})</span></CardTitle>
              </CardHeader>
              <CardContent>
                {opps.items.length ? (
                  <div className="space-y-1">
                    {opps.items.map((o: any) => (
                      <Link key={o.id} href={`/opportunities/${o.id}`} className="group flex items-center gap-3 py-2 px-2 -mx-2 rounded-xl hover:bg-accent transition-colors">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary ring-1 ring-primary/10"><Target className="size-4" /></span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{o.need}</div>
                          <div className="text-[11px] text-muted-foreground truncate">{o.company?.nameAr || o.company?.nameEn || "—"}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <PriorityBadge priority={o.priority} />
                          <OpportunityStatusBadge status={o.status} />
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-2">لا فرص مطابقة.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
