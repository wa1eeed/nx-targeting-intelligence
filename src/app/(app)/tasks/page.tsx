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
import { TodayQueue, CleanupPanel, cleanupCandidates, sortTasks, SORTS, type SortKey } from "./queue-triage";

export const dynamic = "force-dynamic";

const typeLabel: Record<string, string> = {
  Research: "بحث عن شركات",
  Marketing: "كتابة وإرسال رسائل",
  Followup: "متابعة وقراءة نتائج",
  Enrichment: "تكملة بيانات الشركات",
  Custom: "مخصص",
};

function Origin({ by }: { by: string }) {
  const map: Record<string, { label: string; icon: any; cls: string }> = {
    ui: { label: "أنت", icon: User, cls: "bg-muted text-muted-foreground ring-border/60" },
    mcp: { label: "الذكاء الاصطناعي", icon: Bot, cls: "bg-primary/10 text-primary ring-primary/15" },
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
  { key: "failed", label: "فشلت — تحتاجك", statuses: ["Failed"] },
  { key: "done", label: "خلصت", statuses: ["Completed", "Cancelled"] },
  { key: "all", label: "الكل", statuses: ["Pending", "Running", "Failed", "Completed", "Cancelled"] },
] as const;

const LANE_EMPTY: Record<string, { title: string; description: string }> = {
  pending: { title: "ما فيه مهام معلقة", description: "الخطوة التالية: أضف تكليفاً من «اطلب شغل جديد» تحت، ويقرأه الذكاء الاصطناعي في تشغيله الجاي." },
  running: { title: "ما فيه شي ينفذ الحين", description: "الخطوة التالية: إذا فيه معلقة، تنتظر جولة الذكاء الاصطناعي الجاية — راجِع قسم «معلقة»." },
  failed: { title: "لا فشل يحتاج قرارك", description: "ممتاز. الخطوة التالية: ركّز على «مهام اليوم» فوق أو أضف تكليفاً جديداً." },
  done: { title: "ما خلصت مهام بعد", description: "الخطوة التالية: أول مهمة تكتمل أو تُلغى بتظهر هنا بتاريخ انتهائها." },
  all: { title: "الطابور فارغ تماماً", description: "الخطوة التالية: أضف أول تكليف من «اطلب شغل جديد» تحت." },
};

export default async function TasksPage({ searchParams }: { searchParams: { lane?: string; page?: string; opsPage?: string; sort?: string } }) {
  const lane = LANES.find((l) => l.key === searchParams.lane) ?? LANES[0];
  const sort: SortKey = SORTS.some((s) => s.key === searchParams.sort) ? (searchParams.sort as SortKey) : "priority";
  const pageReq = parsePage(searchParams.page);
  const opsPageReq = parsePage(searchParams.opsPage);
  // Lane list: server-side sort + pagination across the whole lane.
  const [laneTasks, openTasks, doneTasks, ops, campaigns, health] = await Promise.all([
    listTasks({ statuses: [...lane.statuses], take: 25, skip: (pageReq - 1) * 25, sort }),
    listTasks({ statuses: ["Pending", "Running", "Failed"], take: 100, skip: 0 }),
    listTasks({ statuses: ["Completed", "Cancelled"], take: 100, skip: 0 }),
    getRecentOperations(20, (opsPageReq - 1) * 20),
    getActiveCampaigns(),
    getTaskQueueHealth(),
  ]);
  const laneCount = (l: (typeof LANES)[number]) => l.statuses.reduce((s, st) => s + (health.counts[st] ?? 0), 0);
  const page = clampPage(pageReq, laneTasks.total, 25);
  const tasks = [...laneTasks];
  const totalOpen = (health.counts.Pending ?? 0) + (health.counts.Running ?? 0) + (health.counts.Failed ?? 0);
  const cleanup = cleanupCandidates([...openTasks, ...doneTasks]);

  return (
    <div className="animate-in">
      <PageHeader
        icon={<ListChecks className="size-5" />}
        title="المهام ووش تنفذ"
        description="اطلب الشغل بكلامك العادي، وشوف وش تنفذ فعلاً."
      />

      <details className="mb-4 rounded-[10px] border border-border bg-card px-3.5 py-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-primary [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2"><Info className="size-4" />كيف تشتغل المهام؟</span>
          <span aria-hidden className="text-muted-foreground">▾</span>
        </summary>
        <div className="space-y-2 pb-3 text-sm leading-relaxed text-muted-foreground">
          <p><strong className="text-foreground">المهمة تكليف ينتظر الذكاء الاصطناعي</strong> يقرأه وينفّذه في جولته الجاية. المنصة ما تشغّله بنفسها؛ هو يسحب المهام المعلّقة عند التشغيل.</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="inline-flex items-center gap-1"><Origin by="ui" /> أنشأتها أنت</span>
            <span className="inline-flex items-center gap-1"><Origin by="mcp" /> أنشأها الذكاء الاصطناعي</span>
            <span className="inline-flex items-center gap-1"><Origin by="system" /> أنشأها المسار آلياً</span>
          </p>
          <p>تنتهي المهمة إذا اكتملت أو فشلت أو ألغيتها. المعلّقة تبقى لين يلتقطها. مواعيد الإرسال يديرها مجدول المسار، مو هذي القائمة.</p>
        </div>
      </details>

      <section aria-label="وضع المهام" className="mb-5">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border shadow-xs sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "معلقة", value: health.counts.Pending, danger: false },
            { label: "قيد التنفيذ", value: health.counts.Running, danger: false },
            { label: "فاشلة", value: health.counts.Failed, danger: health.counts.Failed > 0 },
            { label: "عالقة (انتهى حجزها)", value: health.stuck, danger: health.stuck > 0 },
            { label: "أقدم انتظار", value: health.oldestPendingAgeHours === null ? "لا معلقة" : health.oldestPendingAgeHours < 1 ? "أقل من ساعة" : `${health.oldestPendingAgeHours} ساعة`, danger: false },
            { label: "الإجمالي", value: health.total, danger: false },
          ].map((s) => (
            <div key={s.label} className="bg-card px-4 py-3">
              <div className={`num text-xl font-extrabold ${s.danger ? "text-destructive" : ""}`}>{s.value}</div>
              <div className="mt-0.5 text-[13px] text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
        {/* Lane pills are a status filter for THIS page's content (kept,
            simplified, no counters — owner rule 2026-12-29: counters live
            in the sidebar only; the health strip above is page content). */}
        <nav aria-label="تصفية المهام بالحالة" className="mt-3 flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-[10px] border border-border bg-muted/70 p-1 sm:w-fit">
          {LANES.map((l) => (
            <Link scroll={false} key={l.key} href={`/tasks?lane=${l.key}${sort !== "priority" ? `&sort=${sort}` : ""}`} aria-current={lane.key === l.key ? "page" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-bold transition-colors ${lane.key === l.key ? "bg-card text-primary shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground"} ${l.key === "failed" && laneCount(l) > 0 && lane.key !== l.key ? "text-destructive" : ""}`}>
              {l.label}
            </Link>
          ))}
        </nav>
      </section>

      <TodayQueue tasks={[...openTasks]} totalOpen={totalOpen} />
      <CleanupPanel candidates={cleanup} scanned={openTasks.length + doneTasks.length} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                اطلب شغل جديد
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
                {lane.label}
                <span className="num text-xs font-medium text-muted-foreground">(يعرض {tasks.length} من {laneTasks.total} في المسار)</span>
              </CardTitle>
              <nav aria-label="فرز المهام" className="mt-2 flex flex-wrap items-center gap-1">
                <span className="text-[13px] font-bold text-muted-foreground">الفرز:</span>
                {SORTS.map((s) => (
                  <Link scroll={false} key={s.key} href={`/tasks?lane=${lane.key}${s.key !== "priority" ? `&sort=${s.key}` : ""}`}
                    aria-current={sort === s.key ? "true" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-lg px-3 text-[13px] font-bold transition-colors ${sort === s.key ? "bg-accent text-primary ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}>
                    {s.label}
                  </Link>
                ))}
              </nav>
              
            </CardHeader>
            <CardContent className="pt-0">
              {tasks.length ? (
                <div className="divide-y divide-border">{tasks.map((t) => <TaskRow key={t.id} t={t} />)}</div>
              ) : (
                <EmptyState icon={<CheckCircle2 className="size-6" />} title={LANE_EMPTY[lane.key].title} description={LANE_EMPTY[lane.key].description} />
              )}
              <Pagination total={laneTasks.total} page={page} pageSize={25} basePath="/tasks" params={{ lane: lane.key !== "pending" ? lane.key : undefined, sort: sort !== "priority" ? sort : undefined, opsPage: opsPageReq > 1 ? String(opsPageReq) : undefined }} />
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><Activity className="size-4 text-primary" />وش تنفذ فعلاً <span className="text-xs font-medium text-muted-foreground">({(ops as any).total ?? ops.length} عملية)</span></CardTitle>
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
                <p className="text-sm text-muted-foreground">ما تنفذ شي للحين.</p>
              )}
              <Pagination total={(ops as any).total ?? ops.length} page={clampPage(opsPageReq, (ops as any).total ?? ops.length, 20)} pageSize={20} basePath="/tasks" params={{ lane: lane.key !== "pending" ? lane.key : undefined, sort: sort !== "priority" ? sort : undefined, page: pageReq > 1 ? String(pageReq) : undefined }} paramName="opsPage" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function TaskRow({ t, muted = false }: { t: any; muted?: boolean }) {
  return (
    <div className={`group py-3.5 first:pt-0 last:pb-0 ${muted ? "opacity-75" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <Link href={`/tasks/${t.id}`} className="flex min-w-0 flex-1 items-start gap-2.5">
          <span aria-hidden className={`mt-2 size-2 shrink-0 rounded-full ${statusAccent[t.status] ?? "bg-muted-foreground/40"}`} />
          <p className="line-clamp-2 text-sm font-medium leading-relaxed transition-colors group-hover:text-primary">{t.instructions}</p>
        </Link>
        <div className="flex shrink-0 items-center gap-1.5">
          <PriorityBadge priority={t.priority} />
          <TaskStatusBadge status={t.status} />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 ps-[18px]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Origin by={t.createdBy} />
          <span className="rounded-full bg-muted px-2 py-0.5 font-medium">{typeLabel[t.type]}</span>
          <span className="inline-flex items-center gap-1">أُنشئت <Timestamp value={t.createdAt} /></span>
          {t.campaign ? <Link href={`/campaigns/${t.campaignId}`} className="font-medium hover:text-primary hover:underline">{t.campaign.name}</Link> : null}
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
      {t.error ? <p className="mt-2 rounded-lg bg-destructive/[0.07] px-3 py-2 text-[13px] leading-relaxed text-destructive">خطأ: {t.error}</p> : null}
    </div>
  );
}
