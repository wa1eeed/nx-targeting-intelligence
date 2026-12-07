import Link from "next/link";
import { Search, Building2, Target } from "lucide-react";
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

  return (
    <div>
      <PageHeader
        icon={<Search className="size-5" />}
        title={q ? `نتائج البحث عن «${q}»` : "البحث"}
        description="ابحث في الشركات والفرص بالاسم أو النطاق أو القطاع أو الاحتياج."
      />

      {!q ? (
        <EmptyState icon={<Search className="size-6" />} title="اكتب كلمة للبحث" description="استخدم حقل البحث في الأعلى للعثور على شركة أو فرصة بسرعة." />
      ) : empty ? (
        <EmptyState icon={<Search className="size-6" />} title="لا نتائج" description="جرّب كلمة أخرى أو جزءاً من الاسم/النطاق." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Building2 className="size-4 text-primary" />الشركات ({companies.total})</CardTitle>
            </CardHeader>
            <CardContent>
              {companies.items.length ? (
                <div className="divide-y divide-border">
                  {companies.items.map((c: any) => (
                    <Link key={c.id} href={`/targeting/${c.id}`} className="flex items-center justify-between gap-3 py-2.5 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{c.nameAr || c.nameEn}</div>
                        <div className="text-[11px] text-muted-foreground truncate">{[c.sector, c.city].filter(Boolean).join(" · ") || "—"}</div>
                      </div>
                      <FitBadge rating={c.fitRating} />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا شركات مطابقة.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Target className="size-4 text-primary" />الفرص ({opps.total})</CardTitle>
            </CardHeader>
            <CardContent>
              {opps.items.length ? (
                <div className="divide-y divide-border">
                  {opps.items.map((o: any) => (
                    <Link key={o.id} href={`/opportunities/${o.id}`} className="flex items-center justify-between gap-3 py-2.5 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{o.need}</div>
                        <div className="text-[11px] text-muted-foreground truncate">{o.company?.nameAr || o.company?.nameEn || "—"}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <PriorityBadge priority={o.priority} />
                        <OpportunityStatusBadge status={o.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا فرص مطابقة.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
