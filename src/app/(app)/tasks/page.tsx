import Link from "next/link";
import { ListChecks, Activity, CheckCircle2, XCircle, Info, User, Bot, Zap, Clock, PlayCircle, Ban, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { TaskStatusBadge, PriorityBadge } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { QuickTask } from "@/components/quick-task";
import { listTasks } from "@/lib/services/tasks";
import { getTaskQueueHealth } from "@/lib/services/stats";
import { sliceLabel, latestLabel } from "@/lib/metrics";
import { Pagination, parsePage, clampPage } from "@/components/ui/pagination";
import { getRecentOperations } from "@/lib/services/stats";
import { getActiveCampaigns } from "@/lib/services/campaigns";
import { EditTask, DeleteTask, CancelTask, RetryTask, RecoverStuckTask } from "./task-actions";

export const dynamic = "force-dynamic";

const typeLabel: Record<string, string> = {
  Research: "بحث واستهداف",
  Marketing: "تسويق ومراسلات",
  Followup: "متابعة وتحليل",
  Enrichment: "إثراء بيانات",
  Custom: "مخصص",
};

function Origin({ by }: { by: string }) {
  const map: Record<string, { label: string; icon: any; cls: string }> = {
    ui: { label: "أنت", icon: User, cls: "bg-muted text-muted-foreground ring-border/60" },
    mcp: { label: "Claude", icon: Bot, cls: "bg-primary/10 text-primary ring-primary/15" },
    system: { label: "آلي (مسار)", icon: Zap, cls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20" },
  };
  const m = map[by] ?? map.ui;
  const Icon = m.icon;
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${m.cls}`}><Icon className="size-3" />{m.label}</span>;
}

const statusAccent: Record<string, string> = {
  Pending: "bg-amber-500",
  Running: "bg-primary",
  Completed: "bg-emerald-500",
  Failed: "bg-destructive",
  Cancelled: "bg-muted-foreground/40",
};

const LANES = [
  { key: "pending", label: "معلقة", statuses: ["Pending"] },
  { key: "running", label: "قيد التنفيذ", statuses: ["Running"] },
  { key: "failed", label: "فاشلة — تحتاج قرارك", statuses: ["Failed"] },
  { key: "done", label: "منتهية", statuses: ["Completed", "Cancelled"] },
  { key: "all", label: "الكل", statuses: ["Pending", "Running", "Failed", "Completed", "Cancelled"] },
] as const;

export default async function TasksPage({ searchParams }: { searchParams: { lane?: string; page?: string; opsPage?: string } }) {
  const lane = LANES.find((l) => l.key === searchParams.lane) ?? LANES[0];
  const pageReq = parsePage(searchParams.page);
  const opsPageReq = parsePage(searchParams.opsPage);
  const [tasks, ops, campaigns, health] = await Promise.all([
    listTasks({ statuses: [...lane.statuses], take: 25, skip: (pageReq - 1) * 25 }),
    getRecentOperations(20, (opsPageReq - 1) * 20),
    getActiveCampaigns(),
    getTaskQueueHealth(),
  ]);
  const laneCount = (l: (typeof LANES)[number]) => l.statuses.reduce((s, st) => s + (health.counts[st] ?? 0), 0);

  return (
    <div className="animate-in">
      <PageHeader
        icon={<ListChecks className="size-5" />}
        title="المهام وسجل العمليات"
        description="كلّف Claude بلغة طبيعية، وتابِع ما نُفِّذ فعلاً — لا مجرد وصف."
      />

      {/* How tasks work */}
      <Card className="mb-5 border-primary/15 bg-primary/[0.02]">
        <CardContent className="pt-5 sm:pt-6">
          <div className="flex items-start gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Info className="size-4" /></span>
            <div className="text-xs text-muted-foreground leading-relaxed space-y-2">
              <p><strong className="text-foreground">المهمة = تكليف ينتظر Claude ليقرأه وينفّذه</strong> في جولته القادمة (نموذج سحب: المنصة لا تشغّل Claude، بل Claude يسحب المهام المعلّقة عبر MCP عند تشغيل Cowork).</p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="inline-flex items-center gap-1"><Origin by="ui" /> أنشأتها أنت</span>
                <span className="inline-flex items-center gap-1"><Origin by="mcp" /> أنشأها Claude</span>
                <span className="inline-flex items-center gap-1"><Origin by="system" /> أنشأها مسار التسويق آلياً</span>
              </p>
              <p><strong className="text-foreground">متى تنتهي؟</strong> حين يكملها Claude (مكتملة) أو تفشل (فاشلة) أو تُلغيها أنت. المهمة المعلّقة تبقى حتى يلتقطها. <strong className="text-foreground">الجدولة الزمنية</strong> (أرسِل بعد مدّة) يتولّاها مجدول المسار الداخلي، لا هذه القائمة — المنصة ليس فيها مؤقّت يشغّل Claude.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Queue health — true counts, oldest wait, stuck (Wave 4) */}
      <Card className="mb-5">
        <CardContent className="pt-5 sm:pt-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="font-bold">صحة الطابور</span>
            <span>معلقة <b className="tabular-nums">{health.counts.Pending}</b></span>
            <span>قيد التنفيذ <b className="tabular-nums">{health.counts.Running}</b></span>
            <span className={health.counts.Failed ? "font-bold text-destructive" : ""}>فاشلة <b className="tabular-nums">{health.counts.Failed}</b></span>
            <span>أقدم انتظار: <b>{health.oldestPendingAgeHours === null ? "لا معلقة" : health.oldestPendingAgeHours < 1 ? "أقل من ساعة" : `${health.oldestPendingAgeHours} ساعة`}</b></span>
            <span className={health.stuck ? "font-bold text-destructive" : ""}>عالقة (انتهى حجزها): <b className="tabular-nums">{health.stuck}</b></span>
            <span className="text-muted-foreground">الإجمالي {health.total} مهمة</span>
          </div>
          <nav aria-label="مسارات المهام" className="mt-4 flex flex-wrap gap-2">
            {LANES.map((l) => (
              <Link scroll={false}
                key={l.key}
                href={`/tasks?lane=${l.key}`}
                aria-current={lane.key === l.key ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors ${lane.key === l.key ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/40"} ${l.key === "failed" && laneCount(l) > 0 ? "text-destructive" : ""}`}
              >
                {l.label}
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold tabular-nums">{laneCount(l)}</span>
              </Link>
            ))}
          </nav>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 grad-bg" />
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg grad-bg text-white shadow-card"><Sparkles className="size-4" /></span>
                <span className="grad-text">تكليف جديد لـ Claude</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <QuickTask campaigns={campaigns.map((c) => ({ id: c.id, name: c.name }))} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <PlayCircle className="size-4 text-primary" />
                {lane.label} ({laneCount(lane)})
                <span className="text-xs font-medium text-muted-foreground">({tasks.total} في المسار)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {tasks.length ? (
                <div className="space-y-2.5">{tasks.map((t) => <TaskRow key={t.id} t={t} />)}</div>
              ) : (
                <EmptyState icon={<CheckCircle2 className="size-6" />} title="لا مهام في هذا المسار" description={lane.key === "failed" ? "لا فشل يحتاج قرارك — ممتاز." : "أضف تكليفاً أعلاه ليقرأه Claude في التشغيل التالي."} />
              )}
              <Pagination total={tasks.total} page={clampPage(pageReq, tasks.total, 25)} pageSize={25} basePath="/tasks" params={{ lane: lane.key !== "pending" ? lane.key : undefined, opsPage: opsPageReq > 1 ? String(opsPageReq) : undefined }} />
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><Activity className="size-4 text-primary" />سجل العمليات الفعلية <span className="text-xs font-medium text-muted-foreground">({(ops as any).total ?? ops.length} عملية)</span></CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {ops.length ? (
                <ul className="space-y-3 pe-1">
                  {ops.map((op) => (
                    <li key={op.id} className="flex items-start gap-2.5">
                      {op.status === "ok" ? <CheckCircle2 className="size-4 mt-0.5 text-emerald-500 shrink-0" /> : <XCircle className="size-4 mt-0.5 text-destructive shrink-0" />}
                      <div className="min-w-0">
                        <div className="text-sm leading-snug">{op.summary}</div>
                        <div className="text-xs text-muted-foreground"><span className="font-mono">{op.tool}</span> · {op.source} · <Timestamp value={op.createdAt} /></div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">لا عمليات مسجّلة بعد.</p>
              )}
              <Pagination total={(ops as any).total ?? ops.length} page={clampPage(opsPageReq, (ops as any).total ?? ops.length, 20)} pageSize={20} basePath="/tasks" params={{ lane: lane.key !== "pending" ? lane.key : undefined, page: pageReq > 1 ? String(pageReq) : undefined }} paramName="opsPage" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function TaskRow({ t, muted = false }: { t: any; muted?: boolean }) {
  return (
    <div className={`group relative overflow-hidden rounded-xl border border-border/60 bg-muted/15 p-3 pr-4 transition-all ${muted ? "opacity-75" : "hover:border-primary/30 hover:bg-accent/30"}`}>
      <span className={`absolute inset-y-2.5 right-0 w-1 rounded-full ${statusAccent[t.status] ?? "bg-muted-foreground/40"}`} />
      <div className="ps-2">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/tasks/${t.id}`} className="min-w-0 flex-1">
            <p className="text-sm leading-relaxed group-hover:text-primary transition-colors line-clamp-2">{t.instructions}</p>
          </Link>
          <div className="flex items-center gap-1 shrink-0">
            <PriorityBadge priority={t.priority} />
            <TaskStatusBadge status={t.status} />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 mt-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
            <Origin by={t.createdBy} />
            <span className="rounded-full bg-muted px-2 py-0.5">{typeLabel[t.type]}</span>
            <span className="inline-flex items-center gap-1"><Clock className="size-3" /><Timestamp value={t.createdAt} /></span>
            {t.campaign ? <Link href={`/campaigns/${t.campaignId}`} className="hover:text-primary hover:underline">{t.campaign.name}</Link> : null}
            {t.completedAt ? <span>· انتهت <Timestamp value={t.completedAt} /></span> : null}
          </div>
          <div className="flex items-center gap-0.5">
            {t.status === "Failed" || t.status === "Cancelled" ? <RetryTask id={t.id} /> : null}
            {t.status === "Running" && t.claimExpiresAt && new Date(t.claimExpiresAt) < new Date() ? <RecoverStuckTask id={t.id} /> : null}
            {t.status === "Pending" ? <EditTask task={t} /> : null}
            {t.status === "Pending" || t.status === "Running" ? <CancelTask id={t.id} /> : null}
            <DeleteTask id={t.id} />
          </div>
        </div>
        {t.error ? <p className="text-xs text-destructive mt-1.5 line-clamp-2">خطأ: {t.error}</p> : null}
      </div>
    </div>
  );
}
