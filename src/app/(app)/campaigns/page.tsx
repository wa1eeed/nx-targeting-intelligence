import Link from "next/link";
import { Plus, Megaphone, Building2, Target, Mail, Zap, ShieldCheck, Search as SearchIcon, ArrowLeft } from "lucide-react";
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
        title="الحملات"
        description="كل حملة تقول للذكاء الاصطناعي وش تبيع، ولمن، ووش الشركات اللي يدور عليها."
        action={
          <Button asChild>
            <Link href="/campaigns/new"><Plus className="size-4" />حملة جديدة</Link>
          </Button>
        }
      />
      <nav aria-label="فلترة الحملات بالحالة" className="mb-4 flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-[10px] border border-border bg-muted/70 p-1 sm:w-fit">
        {[
          { key: undefined, label: "الكل", count: all.length },
          { key: "Active", label: "نشطة", count: all.filter((c: any) => c.status === "Active").length },
          { key: "Paused", label: "موقوفة", count: all.filter((c: any) => c.status === "Paused").length },
          { key: "Draft", label: "مسودة", count: all.filter((c: any) => c.status === "Draft").length },
          { key: "Archived", label: "مؤرشفة", count: all.filter((c: any) => c.status === "Archived").length },
        ].map((s) => {
          const on = status === s.key;
          return (
            <Link key={s.label} scroll={false} href={s.key ? `/campaigns?status=${s.key}` : "/campaigns"} aria-current={on ? "page" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-bold transition-colors ${on ? "bg-card text-primary shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}>
              {s.label}
              <span className={`num rounded-full px-1.5 text-xs font-bold ${on ? "bg-accent text-primary" : "bg-muted-foreground/15"}`}>{s.count}</span>
            </Link>
          );
        })}
      </nav>
      {campaigns.length ? (
        <div className="space-y-3">
          {campaigns.map((c: any) => {
            const mm = modeMeta[c.mode] ?? modeMeta.ManualApproval;
            const ModeIcon = mm.icon;
            return (
            <Link key={c.id} href={`/campaigns/${c.id}`} aria-label={`فتح الحملة: ${c.name}`} className="group animate-in block press rounded-xl">
              <Card className="card-hover">
                <CardContent className="flex flex-col gap-4 pt-5 sm:pt-5 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-accent text-primary">
                      <Megaphone className="size-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold leading-snug group-hover:text-primary transition-colors">{c.name}</h3>
                        <CampaignStatusBadge status={c.status} />
                      </div>
                      {c.objective ? <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground text-pretty">{c.objective}</p> : null}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <PriorityBadge priority={c.priority} />
                        <Badge variant="muted" className={mm.cls}><ModeIcon className="size-3" />{campaignModeLabel[c.mode]}</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="grid shrink-0 grid-cols-3 gap-px overflow-hidden rounded-[10px] border border-border bg-border lg:w-[330px]">
                    <div className="bg-[hsl(var(--surface-2))] px-2 py-2.5 text-center"><div className="num text-lg font-extrabold">{c._count.companies}</div><div className="text-xs text-muted-foreground">شركة</div></div>
                    <div className="bg-[hsl(var(--surface-2))] px-2 py-2.5 text-center"><div className="num text-lg font-extrabold text-primary">{c._count.opportunities}</div><div className="text-xs text-muted-foreground">فرصة</div></div>
                    <div className="bg-[hsl(var(--surface-2))] px-2 py-2.5 text-center"><div className="num text-lg font-extrabold">{c._count.emails}</div><div className="text-xs text-muted-foreground">رسالة وارد وصادر</div></div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-primary">فتح الحملة<ArrowLeft className="size-4" /></span>
                </CardContent>
              </Card>
            </Link>
          );})}
        </div>
      ) : (
        <EmptyState
          icon={<Megaphone className="size-6" />}
          title={status ? "لا حملات بهذي الحالة" : "لا حملات بعد"}
          description="سو أول حملة وقل فيها وش تبيع ولمن."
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
