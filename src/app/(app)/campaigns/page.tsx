import Link from "next/link";
import { Plus, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/page-header";
import { EntityCard } from "@/components/ui/entity-card";
import { CampaignStatusBadge, campaignModeLabel } from "@/lib/labels";
import { listCampaigns } from "@/lib/services/campaigns";
import { Pagination, parsePage, paginate } from "@/components/ui/pagination";

export const dynamic = "force-dynamic";

const priorityAccent: Record<string, string> = {
  Urgent: "bg-destructive",
  High: "bg-amber-500",
};

/**
 * الحملات — one job: pick a campaign to run or check.
 * Unified cards: name, objective as context, approval mode +
 * companies/opportunities as fixed-width data columns, one status badge
 * in the end zone. No counters on the filter.
 */
export default async function CampaignsPage({ searchParams }: { searchParams: { status?: string; page?: string } }) {
  const status = ["Draft", "Active", "Paused", "Archived"].includes(searchParams.status ?? "") ? searchParams.status : undefined;
  // Archived campaigns hide from the default list; only the مؤرشفة filter shows them.
  const all = await listCampaigns({ includeArchived: status === "Archived" });
  const filtered = status ? all.filter((c: any) => c.status === status) : all;
  const { pageItems: campaigns, page, total } = paginate(filtered, parsePage(searchParams.page), 12);
  return (
    <div>
      <PageHeader
        icon={<Megaphone className="size-5" />}
        title="الحملات"
        description="أطلق حملة بخمس خطوات: وش تبيع، لمن، الرسالة ورحلتها، حدود الإرسال، ثم مراجعة قبل أي إرسال."
        action={
          <Button asChild size="lg" className="min-h-12 px-5 text-base font-extrabold shadow-sm">
            <Link href="/campaigns/new"><Plus className="size-5" />أطلق حملة جديدة</Link>
          </Button>
        }
      />
      <nav aria-label="فلترة الحملات بالحالة" className="mb-4 flex max-w-full items-center gap-2 overflow-x-auto no-scrollbar p-0.5 sm:w-fit">
        {[
          { key: undefined, label: "الكل" },
          { key: "Active", label: "نشطة" },
          { key: "Paused", label: "موقوفة" },
          { key: "Draft", label: "مسودة" },
          { key: "Archived", label: "مؤرشفة" },
        ].map((s) => {
          const on = status === s.key;
          return (
            <Link key={s.label} scroll={false} href={s.key ? `/campaigns?status=${s.key}` : "/campaigns"} aria-current={on ? "page" : undefined}
              className={`inline-flex min-h-12 shrink-0 items-center rounded-[16px] border px-4 text-sm font-bold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${on ? "border-transparent bg-gradient-to-l from-[#046077] to-[#0b3556] text-white" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}>
              {s.label}
            </Link>
          );
        })}
      </nav>
      {campaigns.length ? (
        <div className="space-y-2">
          {campaigns.map((c: any) => (
            <EntityCard
              className="rounded-[22px] shadow-sm hover:border-primary/30"
              key={c.id}
              href={`/campaigns/${c.id}`}
              ariaLabel={`فتح الحملة: ${c.name}`}
              accentClassName={priorityAccent[c.priority]}
              leading={
                <span className="hidden size-10 items-center justify-center text-[#046077] sm:flex">
                  <Megaphone className="size-6" strokeWidth={1.7} aria-hidden />
                </span>
              }
              title={c.name}
              badge={<CampaignStatusBadge status={c.status} />}
              context={c.objective || undefined}
              stats={[
                { label: "من يقرر إن الرسالة تطلع", size: "xl", span: true, value: campaignModeLabel[c.mode] },
                { label: "العملاء المحتملون", size: "sm", value: c._count.companies },
                { label: "الفرص", size: "sm", value: c._count.opportunities },
              ]}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Megaphone className="size-6" />}
          title={status ? "لا حملات بهذي الحالة" : "لا حملات بعد"}
          description={status ? "غير الفلتر أو سو حملة جديدة." : "سو أول حملة وقل فيها وش تبيع ولمن."}
          action={
            <Button asChild size="lg" className="min-h-12 px-5 text-base font-extrabold shadow-sm">
              <Link href="/campaigns/new"><Plus className="size-5" />أطلق حملة جديدة</Link>
            </Button>
          }
        />
      )}
      <Pagination total={total} page={page} pageSize={12} basePath="/campaigns" params={{ status }} />
    </div>
  );
}
