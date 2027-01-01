import Link from "next/link";
import { ListChecks, Activity, CheckCircle2, XCircle, Info, Clock, PlayCircle, Ban, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { TaskStatusBadge, priorityLabel } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { QuickTask } from "@/components/quick-task";
import { listTasks } from "@/lib/services/tasks";
import { getTaskQueueHealth } from "@/lib/services/stats";
import { Pagination, parsePage, clampPage } from "@/components/ui/pagination";
import { getRecentOperations } from "@/lib/services/stats";
import { getActiveCampaigns } from "@/lib/services/campaigns";
import { EditTask, DeleteTask, CancelTask, RetryTask, RecoverStuckTask } from "./task-actions";
import { CleanupPanel, cleanupCandidates, triageReason, SORTS, type SortKey } from "./queue-triage";
import { TASK_LANES, taskLaneCounts } from "@/lib/task-lanes";
import { groupActivity } from "@/lib/activity-feed";
import { dueLabel } from "./queue-triage";
import { PriorityBadge } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { HeartPulse, Megaphone, Building2, ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

const typeLabel: Record<string, string> = {
  Research: "بحث عن عملاء محتملين",
  Marketing: "كتابة وإرسال رسائل",
  Followup: "متابعة وقراءة نتائج",
  Enrichment: "تكملة بيانات العملاء المحتملين",
  Custom: "مخصص",
};

const statusAccent: Record<string, string> = {
  Pending: "bg-amber-500",
  Running: "bg-[#046077]",
  Completed: "bg-emerald-500",
  Failed: "bg-destructive",
  Cancelled: "bg-muted-foreground/40",
};

const LANES = TASK_LANES;

const LANE_EMPTY: Record<string, { title: string; description: string }> = {
  pending: { title: "ما فيه مهام معلقة", description: "الخطوة التالية: أضف تكليفاً من «اطلب شغل جديد» تحت، ويقرأه الذكاء الاصطناعي في تشغيله الجاي." },
  running: { title: "ما فيه شي ينفذ الحين", description: "الخطوة التالية: إذا فيه معلقة، تنتظر جولة الذكاء الاصطناعي الجاية — راجِع قسم «معلقة»." },
  failed: { title: "لا فشل يحتاج قرارك", description: "ممتاز. الخطوة التالية: ركّز على «مهام اليوم» فوق أو أضف تكليفاً جديداً." },
  done: { title: "ما خلصت مهام بعد", description: "الخطوة التالية: أول مهمة تكتمل أو تُلغى بتظهر هنا بتاريخ انتهائها." },
  all: { title: "الطابور فارغ تماماً", description: "الخطوة التالية: أضف أول تكليف من «اطلب شغل جديد» تحت." },
};

export default async function TasksPage({ searchParams }: { searchParams: { lane?: string; page?: string; opsPage?: string; sort?: string } }) {
  const lane = LANES.find((l) => l.key === searchParams.lane) ?? LANES[0];
  const sort: SortKey = SORTS.some((s) => s.key === searchParams.sort) ? (searchParams.sort as SortKey) : "newest";
  const pageReq = parsePage(searchParams.page);
  const opsPageReq = parsePage(searchParams.opsPage);
  // Lane list: server-side sort + pagination across the whole lane.
  const [laneTasks, openTasks, doneTasks, ops, campaigns, health] = await Promise.all([
    listTasks({ statuses: [...lane.statuses], take: 25, skip: (pageReq - 1) * 25, sort }),
    listTasks({ statuses: ["Pending", "Running", "Failed"], take: 100, skip: 0 }),
    listTasks({ statuses: ["Completed", "Cancelled"], take: 100, skip: 0 }),
    getRecentOperations(200, 0),
    getActiveCampaigns(),
    getTaskQueueHealth(),
  ]);
  const laneCounts = taskLaneCounts(health.counts);
  const laneCount = (l: (typeof LANES)[number]) => laneCounts[l.key];
  const page = clampPage(pageReq, laneTasks.total, 25);
  const tasks = [...laneTasks];
  const cleanup = cleanupCandidates([...openTasks, ...doneTasks]);
  const activity = groupActivity(ops as any);

  return (
    <div className="animate-in">
      {/* ترويسة بتدرج أخضر مزرق — مستلهمة من Figma، نفس العناصر */}
      <section className="mb-5 overflow-hidden rounded-[22px] bg-gradient-to-l from-[#046077] via-[#075a72] to-[#0b3556] p-5 text-white shadow-md sm:p-7" aria-label="قائمة المهام">
        <div className="[&_h1]:text-white [&_p]:text-white/85 [&_.bg-accent]:bg-transparent [&_.bg-accent]:text-white [&_.mb-5]:mb-0">
          <PageHeader
            icon={<ListChecks className="size-5" />}
            title="قائمة المهام"
            description="اطلب شغل، وتابع وش تنفذ."
          />
        </div>
      </section>

      <details className="mb-4 rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.05] to-transparent px-4 py-1 shadow-sm">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg text-sm font-bold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2"><Info className="size-5 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />كيف تشتغل المهام؟</span>
          <span aria-hidden className="text-muted-foreground">▾</span>
        </summary>
        <div className="space-y-2 pb-3 text-sm leading-relaxed text-muted-foreground">
          <p><strong className="text-foreground">المهمة تكليف ينتظر الذكاء الاصطناعي</strong> يقرأه وينفّذه في جولته الجاية. المنصة ما تشغّله بنفسها؛ هو يسحب المهام المعلّقة عند التشغيل.</p>
          <p>تنتهي المهمة إذا اكتملت أو فشلت أو ألغيتها. المعلّقة تبقى لين يلتقطها. مواعيد الإرسال يديرها مجدول المسار، مو هذي القائمة.</p>
        </div>
      </details>

      {(health.counts.Failed ?? 0) > 0 || health.stuck > 0 ? (
        <p role="alert" className="mb-4 rounded-[22px] border border-destructive/30 bg-gradient-to-l from-destructive/[0.10] to-transparent px-4 py-3 text-sm font-bold text-destructive shadow-sm">
          {(health.counts.Failed ?? 0) > 0 ? "فيه مهام فاشلة تحتاج قرارك. " : ""}
          {health.stuck > 0 ? "وفيه مهام عالقة انتهى حجز تنفيذها." : ""}{" "}
          <Link href="/tasks?lane=failed" className="underline">راجعها</Link>
        </p>
      ) : null}
      <section aria-label="تصفية المهام" className="mb-5">
        <nav aria-label="تصفية المهام بالحالة" className="mt-3 flex max-w-full items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:w-fit">
          {LANES.map((l) => (
            <Link scroll={false} key={l.key} href={`/tasks?lane=${l.key}${sort !== "newest" ? `&sort=${sort}` : ""}`} aria-current={lane.key === l.key ? "page" : undefined}
              className={`inline-flex min-h-12 shrink-0 items-center gap-2 rounded-[16px] border px-4 text-sm font-bold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${lane.key === l.key ? "border-transparent bg-gradient-to-l from-[#046077] to-[#0b3556] text-white" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"} ${l.key === "failed" && laneCount(l) > 0 && lane.key !== l.key ? "text-destructive" : ""}`}>
              {l.label}
              <span aria-label={`${laneCount(l)} مهمة`} className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1.5 text-[13px] font-extrabold tabular-nums ${laneCount(l) === 0 ? (lane.key === l.key ? "bg-white/20 text-white/70" : "bg-muted text-muted-foreground/70") : l.key === "failed" ? "bg-destructive text-destructive-foreground" : lane.key === l.key ? "bg-white text-[#046077]" : "bg-[#046077] text-white"}`}>{laneCount(l)}</span>
            </Link>
          ))}
        </nav>
      </section>

      {cleanup.length ? (
        <details className="mb-5 rounded-[22px] border border-border bg-card px-4 py-1 shadow-sm transition-colors hover:border-primary/30">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg text-sm font-bold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 [&::-webkit-details-marker]:hidden">
            <span className="inline-flex min-h-11 items-center rounded-[16px] bg-gradient-to-l from-[#046077] to-[#0b3556] px-4 font-bold text-white shadow-sm">نظّف الطابور</span>
            <span aria-hidden className="text-muted-foreground">▾</span>
          </summary>
          <div className="pb-4"><CleanupPanel candidates={cleanup} scanned={openTasks.length + doneTasks.length} /></div>
        </details>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="rounded-[22px] shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />
                اطلب شغل جديد
              </CardTitle>
            </CardHeader>
            <CardContent>
              <QuickTask campaigns={campaigns.map((c) => ({ id: c.id, name: c.name }))} />
            </CardContent>
          </Card>

          <Card className="rounded-[22px] shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <PlayCircle className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />
{lane.label}
              </CardTitle>
              <nav aria-label="فرز المهام" className="mt-2 flex flex-wrap items-center gap-1">
                <span className="text-[13px] font-bold text-muted-foreground">الفرز:</span>
                {SORTS.map((s) => (
                  <Link scroll={false} key={s.key} href={`/tasks?lane=${lane.key}${s.key !== "newest" ? `&sort=${s.key}` : ""}`}
                    aria-current={sort === s.key ? "true" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-full border px-3.5 text-[13px] font-bold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${sort === s.key ? "border-transparent bg-gradient-to-l from-[#046077] to-[#0b3556] text-white" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}>
                    {s.label}
                  </Link>
                ))}
              </nav>
              
            </CardHeader>
            <CardContent className="pt-0">
              {tasks.length ? (
                <div className="space-y-3">{tasks.map((t) => <TaskRow key={t.id} t={t} />)}</div>
              ) : (
                <EmptyState icon={<CheckCircle2 className="size-6" />} title={LANE_EMPTY[lane.key].title} description={LANE_EMPTY[lane.key].description} />
              )}
              <Pagination total={laneTasks.total} page={page} pageSize={25} basePath="/tasks" params={{ lane: lane.key !== "pending" ? lane.key : undefined, sort: sort !== "newest" ? sort : undefined, opsPage: opsPageReq > 1 ? String(opsPageReq) : undefined }} />
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="rounded-[22px] shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><Activity className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />وش تنفذ فعلاً</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">ملخص ما نفذته المنصة فعلاً، مجمعاً بالحدث بدل سطر لكل نبضة.</p>
              {activity.heartbeat ? (
                <p className="mb-3 flex items-center gap-2 rounded-[18px] bg-gradient-to-l from-emerald-500/[0.12] to-transparent px-3.5 py-2.5 text-[13px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <HeartPulse className="size-4 shrink-0" aria-hidden />
                  المجدول سليم — آخر فحص <Timestamp value={activity.heartbeat.latestAt} />
                </p>
              ) : null}
              {activity.entries.length ? (
                <ul className="space-y-2.5">
                  {activity.entries.map((e) => (
                    <li key={e.key} className="rounded-[18px] border border-border px-3.5 py-3 shadow-sm transition-colors hover:border-primary/30">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
                          {e.errors ? <XCircle className="size-4 text-destructive" aria-hidden /> : <CheckCircle2 className="size-4 text-emerald-500" aria-hidden />}
                          {e.label}
                        </span>
                        <Badge variant={e.errors ? "danger" : "muted"}>{e.count} مرة{e.errors ? ` · ${e.errors} خطأ` : ""}</Badge>
                      </div>
                      {e.detail && e.detail !== e.label ? <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{e.detail}</p> : null}
                      <p className="mt-1 text-xs text-muted-foreground">آخرها <Timestamp value={e.latestAt} /></p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">ما تنفذ شي ذو معنى للحين غير فحوص المجدول.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function TaskRow({ t }: { t: any }) {
  const company = t.opportunity?.company;
  return (
    <article className="group relative overflow-clip rounded-[22px] border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/40 sm:p-5">
      <span aria-hidden className={`absolute inset-y-0 start-0 w-1 ${statusAccent[t.status] ?? "bg-muted-foreground/40"}`} />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <TaskStatusBadge status={t.status} />
          <PriorityBadge priority={t.priority} />
          <Badge variant="muted">{typeLabel[t.type] ?? t.type}</Badge>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"><Clock className="size-3.5" aria-hidden />{dueLabel(t)}</span>
      </div>
      <Link href={`/tasks/${t.id}`} className="mt-2.5 block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
        <p className="line-clamp-3 text-[15px] font-bold leading-relaxed transition-colors group-hover:text-primary">{t.instructions}</p>
      </Link>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
        {company ? <Link href={`/targeting/${company.id}`} className="inline-flex items-center gap-1 font-semibold hover:text-primary"><Building2 className="size-3.5" aria-hidden />{company.nameAr || company.nameEn}</Link> : null}
        {t.campaign ? <Link href={`/campaigns/${t.campaignId}`} className="inline-flex items-center gap-1 hover:text-primary"><Megaphone className="size-3.5" aria-hidden />{t.campaign.name}</Link> : null}
        <span>من {t.createdBy === "mcp" ? "الذكاء الاصطناعي" : t.createdBy === "system" ? "المسار آلياً" : "عندك"}</span>
        <span>أُنشئت <Timestamp value={t.createdAt} /></span>
        {t.dueAt ? <span>الاستحقاق <Timestamp value={t.dueAt} /></span> : null}
        {t.completedAt ? <span>انتهت <Timestamp value={t.completedAt} /></span> : null}
      </div>
      {t.error ? <p className="mt-2.5 rounded-[18px] bg-gradient-to-l from-destructive/[0.10] to-transparent px-3.5 py-2.5 text-[13px] leading-relaxed text-destructive">خطأ: {t.error}</p> : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
        <p className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-bold text-[#046077]"><ArrowLeft className="size-3.5 shrink-0" aria-hidden />{triageReason(t)}</p>
        <div className="flex items-center gap-0.5">
          {t.status === "Failed" || t.status === "Cancelled" ? <RetryTask id={t.id} /> : null}
          {t.status === "Running" && t.claimExpiresAt && new Date(t.claimExpiresAt) < new Date() ? <RecoverStuckTask id={t.id} /> : null}
          {t.status === "Pending" ? <EditTask task={t} /> : null}
          {t.status === "Pending" || t.status === "Running" ? <CancelTask id={t.id} /> : null}
          <DeleteTask id={t.id} />
        </div>
      </div>
    </article>
  );
}
