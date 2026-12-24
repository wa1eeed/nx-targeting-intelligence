import Link from "next/link";
import { Search, Building2, Target, Megaphone, Mail, FileText, Share2, ListChecks, Settings, ArrowLeft, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { unifiedSearch, searchTotal, type SearchGroups } from "@/lib/services/search";
import { SEARCH_SCOPE_LABEL } from "@/lib/metrics";

export const dynamic = "force-dynamic";

const GROUPS: { key: keyof SearchGroups; label: string; icon: any }[] = [
  { key: "companies", label: "الشركات", icon: Building2 },
  { key: "opportunities", label: "الفرص", icon: Target },
  { key: "campaigns", label: "الحملات", icon: Megaphone },
  { key: "messages", label: "المراسلات", icon: Mail },
  { key: "landingPages", label: "صفحات الهبوط", icon: FileText },
  { key: "socialPosts", label: "منشورات السوشيال", icon: Share2 },
  { key: "tasks", label: "المهام", icon: ListChecks },
  { key: "settings", label: "أقسام الإعدادات", icon: Settings },
];

/** Wave 4: /search and ⌘K share one service and the same groups. */
export default async function SearchPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? "").trim();
  let groups: SearchGroups | null = null;
  let failed = false;
  if (q.length >= 2) {
    try {
      groups = await unifiedSearch(q, 25);
    } catch {
      failed = true;
    }
  }
  const total = groups ? searchTotal(groups) : 0;

  const form = (
    <form action="/search" className="mx-auto max-w-xl">
      <label htmlFor="search-q" className="mb-1 block text-xs font-semibold">بحث موحّد</label>
      <div className="group relative">
        <Search className="absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground pointer-events-none transition-colors group-focus-within:text-primary" />
        <input
          id="search-q"
          name="q"
          autoFocus={!q}
          defaultValue={q}
          placeholder="ابحث بالاسم أو النطاق أو البريد أو الجوال أو الاحتياج…"
          className="h-14 w-full rounded-2xl border border-border/70 bg-card pr-11 pl-4 text-base shadow-sm transition-all placeholder:text-muted-foreground/70 focus:outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
        />
      </div>
      <p className="mt-2 text-center text-xs leading-relaxed text-muted-foreground">{SEARCH_SCOPE_LABEL}</p>
    </form>
  );

  return (
    <div className="animate-in">
      <PageHeader
        icon={<Search className="size-5" />}
        title={q ? `نتائج «${q}»` : "البحث"}
        description="نفس بحث ⌘K بالضبط — نفس المجموعات ونفس النتائج."
      />
      <div className="mb-6">{form}</div>

      {failed ? (
        <div role="alert" className="flex items-center gap-2 rounded-2xl border border-destructive/25 bg-destructive/[0.06] px-4 py-4 text-sm font-semibold text-destructive">
          <AlertTriangle className="size-5 shrink-0" />
          تعذّر تنفيذ البحث الآن — هذا فشل تقني، وليس «لا نتائج». أعد المحاولة بعد قليل.
        </div>
      ) : !q || q.length < 2 ? (
        <EmptyState icon={<Search className="size-6" />} title="اكتب حرفين على الأقل" description={SEARCH_SCOPE_LABEL} />
      ) : total === 0 ? (
        <EmptyState icon={<Search className="size-6" />} title="لا نتائج مطابقة" description="جرّب كلمة أخرى أو جزءاً من الاسم/النطاق/البريد." />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {GROUPS.map(({ key, label, icon: Icon }) => {
            const items = groups![key];
            if (!items.length) return null;
            return (
              <Card key={key}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Icon className="size-4 text-primary" />
                    {label} <span className="font-normal text-muted-foreground">({items.length}{items.length === 25 ? " — أول 25" : ""})</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    {items.map((it) => (
                      <Link key={it.id} href={it.href} className="group flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 -mx-2 transition-colors hover:bg-accent">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary ring-1 ring-primary/10">
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold group-hover:text-primary transition-colors">{it.title}</span>
                          {it.subtitle ? <span className="block truncate text-[11px] text-muted-foreground">{it.subtitle}</span> : null}
                        </span>
                        <ArrowLeft className="size-4 shrink-0 text-muted-foreground/30 transition-all group-hover:-translate-x-0.5 group-hover:text-primary" />
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
