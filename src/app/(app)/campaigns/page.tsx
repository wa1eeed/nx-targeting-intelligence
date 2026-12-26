import Link from "next/link";
import { Plus, Megaphone, Building2, Target, Mail, Zap, ShieldCheck, Search as SearchIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/page-header";
import { CampaignStatusBadge, PriorityBadge, campaignModeLabel } from "@/lib/labels";
import { listCampaigns } from "@/lib/services/campaigns";
import { Pagination, parsePage, paginate } from "@/components/ui/pagination";

const modeMeta: Record<string, { icon: any; cls: string }> = {
  ResearchOnly: { icon: SearchIcon, cls: "text-sky-700 dark:text-sky-300" },
  ManualApproval: { icon: ShieldCheck, cls: "text-amber-800 dark:text-amber-300" },
  RestrictedAutoSend: { icon: Zap, cls: "text-primary" },
};

export const dynamic = "force-dynamic";

export default async function CampaignsPage({ searchParams }: { searchParams: { status?: string; page?: string } }) {
  const all = await listCampaigns();
  const status = ["Draft", "Active", "Paused", "Archived"].includes(searchParams.status ?? "") ? searchParams.status : undefined;
  const filtered = status ? all.filter((c: any) => c.status === status) : all;
  const { pageItems: campaigns, page, total } = paginate(filtered, parsePage(searchParams.page), 12);
  return (
    <div>
      <PageHeader
        icon={<Megaphone className="size-5" />}
        title="حملات الاستهداف"
        description="الحملة مجموعة تعليمات وأهداف يقرأها Claude في كل تشغيل. حدّد ما تريد بيعه ومن تريد استهدافه، وسيتولى Claude البحث والتحليل وفق هذه المعايير."
        action={
          <Button asChild>
            <Link href="/campaigns/new"><Plus className="size-4" />حملة جديدة</Link>
          </Button>
        }
      />
      {status ? (
        <p className="mb-4 text-sm text-muted-foreground">
          فلتر نشط: حملات بحالة <b className="text-foreground">{status === "Active" ? "نشطة" : status}</b> — {total} من {all.length}.{" "}
          <Link href="/campaigns" className="font-semibold text-primary hover:underline">عرض الكل</Link>
        </p>
      ) : null}
      {campaigns.length ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {campaigns.map((c: any) => {
            const mm = modeMeta[c.mode] ?? modeMeta.ManualApproval;
            const ModeIcon = mm.icon;
            const active = c.status === "Active";
            return (
            <Link key={c.id} href={`/campaigns/${c.id}`} aria-label={`فتح الحملة: ${c.name}`} className="group animate-in block min-h-11 press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-2xl">
              <Card className="h-full card-hover hover:border-primary/40 overflow-hidden">
                <div className={active ? "h-1 grad-bg" : "h-1 bg-border"} />
                <CardContent className="pt-5 sm:pt-6">
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/10">
                        <Megaphone className="size-4" />
                      </span>
                      <h3 className="font-bold leading-tight text-[15px] group-hover:text-primary transition-colors text-balance">{c.name}</h3>
                    </div>
                    <CampaignStatusBadge status={c.status} />
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed min-h-[2.5rem] text-pretty">
                    {c.objective || "—"}
                  </p>
                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    <PriorityBadge priority={c.priority} />
                    <Badge variant="muted" className={mm.cls}><ModeIcon className="size-3" />{campaignModeLabel[c.mode]}</Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3.5 border-t border-border/70">
                    <div className="text-center"><div className="text-base font-bold tabular-nums">{c._count.companies}</div><div className="text-xs text-muted-foreground inline-flex items-center gap-0.5"><Building2 className="size-2.5" />شركة</div></div>
                    <div className="text-center"><div className="text-base font-bold tabular-nums text-primary">{c._count.opportunities}</div><div className="text-xs text-muted-foreground inline-flex items-center gap-0.5"><Target className="size-2.5" />فرصة</div></div>
                    <div className="text-center"><div className="text-base font-bold tabular-nums">{c._count.emails}</div><div className="text-xs text-muted-foreground inline-flex items-center gap-0.5"><Mail className="size-2.5" />رسالة (وارد+صادر)</div></div>
                  </div>
                  <div className="mt-3 text-xs font-semibold text-primary">فتح الحملة</div>
                </CardContent>
              </Card>
            </Link>
          );})}
        </div>
      ) : (
        <EmptyState
          icon={<Megaphone className="size-6" />}
          title="لا توجد حملات بعد"
          description="أنشئ أول حملة لتحدد لـ Claude ما تريد بيعه ومن تريد استهدافه."
          action={
            <Button asChild>
              <Link href="/campaigns/new"><Plus className="size-4" />حملة جديدة</Link>
            </Button>
          }
        />
      )}
      <Pagination total={total} page={page} pageSize={12} basePath="/campaigns" params={{ status }} />
    </div>
  );
}
