import Link from "next/link";
import { Search, Building2, Target, Megaphone, Mail, FileText, ListChecks, Settings, AlertTriangle } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/page-header";
import { unifiedSearch, searchTotal, type SearchGroups } from "@/lib/services/search";
import { SEARCH_SCOPE_LABEL } from "@/lib/metrics";
import { EntityCard } from "@/components/ui/entity-card";

export const dynamic = "force-dynamic";

const GROUPS: { key: keyof SearchGroups; label: string; icon: any }[] = [
  { key: "companies", label: "العملاء المحتملون", icon: Building2 },
  { key: "opportunities", label: "الفرص", icon: Target },
  { key: "campaigns", label: "الحملات", icon: Megaphone },
  { key: "messages", label: "الرسائل", icon: Mail },
  { key: "landingPages", label: "صفحات العرض", icon: FileText },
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
    <form action="/search" className="max-w-2xl rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.06] to-transparent p-4 shadow-sm sm:p-5">
      <label htmlFor="search-q" className="mb-1.5 block text-[13px] font-bold">ابحث في كل شيء</label>
      <div className="group relative">
        <Search className="absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground pointer-events-none transition-colors group-focus-within:text-primary" />
        <input
          id="search-q"
          name="q"
          autoFocus={!q}
          defaultValue={q}
          placeholder="ابحث بالاسم أو النطاق أو البريد أو الجوال أو الاحتياج…"
          className="h-12 w-full rounded-[16px] border border-input bg-card ps-11 pe-4 text-base shadow-xs transition-colors placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </div>
          </form>
  );

  return (
    <div className="animate-in">
      <PageHeader
        icon={<Search className="size-5" />}
        title={q ? `نتائج «${q}»` : "البحث"}
      />
      <div className="mb-6">{form}</div>

      {failed ? (
        <div role="alert" className="flex items-center gap-2 rounded-[16px] bg-gradient-to-l from-destructive/[0.09] to-transparent px-4 py-3.5 text-sm font-bold text-destructive">
          <AlertTriangle className="size-5 shrink-0" />
          تعذّر تنفيذ البحث الآن — هذا فشل تقني، وليس «لا نتائج». أعد المحاولة بعد قليل.
        </div>
      ) : !q || q.length < 2 ? (
        <EmptyState icon={<Search className="size-6" />} title="اكتب حرفين على الأقل" description={SEARCH_SCOPE_LABEL} />
      ) : total === 0 ? (
        <EmptyState icon={<Search className="size-6" />} title="ما لقينا شيء" description="جرّب كلمة أخرى أو جزءاً من الاسم/النطاق/البريد." />
      ) : (
        <div className="max-w-3xl space-y-6">
          {GROUPS.map(({ key, label, icon: Icon }) => {
            const items = groups![key];
            if (!items.length) return null;
            return (
              <section key={key} aria-label={label}>
                <h2 className="mb-2 flex items-center gap-2 text-sm font-extrabold">
                  <Icon className="size-4 text-primary" />{label}
                  {items.length === 25 ? <span className="text-[13px] font-medium text-muted-foreground">أول 25 نتيجة — ضيّق كلمة البحث</span> : null}
                </h2>
                <div className="grid gap-2">
                  {items.map((it) => (
                    <EntityCard
                      className="rounded-[22px] shadow-sm transition-colors hover:border-primary/30"
                      key={it.id}
                      href={it.href}
                      ariaLabel={`فتح ${it.title}`}
                      leading={<span className="flex size-10 items-center justify-center text-primary"><Icon className="size-5" /></span>}
                      title={it.title}
                      context={it.subtitle || undefined}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
