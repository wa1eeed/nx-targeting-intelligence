import Link from "next/link";
import { ListChecks, Activity, CheckCircle2, XCircle, Info, User, Bot, Zap, Clock, PlayCircle, Ban, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { TaskStatusBadge, PriorityBadge } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { QuickTask } from "@/components/quick-task";
import { listTasks } from "@/lib/services/tasks";
import { getRecentOperations } from "@/lib/services/stats";
import { getActiveCampaigns } from "@/lib/services/campaigns";
import { EditTask, DeleteTask, CancelTask } from "./task-actions";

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
    system: { label: "آلي (مسار)", icon: Zap, cls: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-emerald-500/20" },
  };
  const m = map[by] ?? map.ui;
  const Icon = m.icon;
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${m.cls}`}><Icon className="size-3" />{m.label}</span>;
}

const statusAccent: Record<string, string> = {
  Pending: "bg-amber-500",
  Running: "bg-primary",
  Completed: "bg-emerald-500",
  Failed: "bg-destructive",
  Cancelled: "bg-muted-foreground/40",
};

export default async function TasksPage() {
  const [tasks, ops, campaigns] = await Promise.all([
    listTasks({ take: 60 }),
    getRecentOperations(30),
    getActiveCampaigns(),
  ]);

  const pending = tasks.filter((t) => t.status === "Pending" || t.status === "Running");
  const doneOrOther = tasks.filter((t) => !(t.status === "Pending" || t.status === "Running"));

  return (
    <div className="animate-in">
      <PageHeader
        icon={<ListChecks className="size-5" />}
        title="المهام وسجل العمليات"
        description="كلّف Claude بلغة طبيعية، وتابِع ما نُفِّذ فعلاً — لا مجرد وصف."
      />

      {/* How tasks work */}
      <Card className="mb-5 border-primary/15 bg-primary/[0.02]">
        <CardContent className="pt-5">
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
              <CardTitle className="flex items-center gap-2"><PlayCircle className="size-4 text-primary" />قيد الانتظار والتنفيذ ({pending.length})</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {pending.length ? (
                <div className="space-y-2.5">{pending.map((t) => <TaskRow key={t.id} t={t} />)}</div>
              ) : (
                <EmptyState icon={<CheckCircle2 className="size-6" />} title="لا مهام معلّقة" description="أضف تكليفاً أعلاه ليقرأه Claude في التشغيل التالي." />
              )}
            </CardContent>
          </Card>

          {doneOrOther.length ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-muted-foreground"><Ban className="size-4" />منتهية ({doneOrOther.length})</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-2.5">{doneOrOther.map((t) => <TaskRow key={t.id} t={t} muted />)}</div>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><Activity className="size-4 text-primary" />سجل العمليات الفعلية</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {ops.length ? (
                <ul className="space-y-3 max-h-[70vh] overflow-y-auto pe-1">
                  {ops.map((op) => (
                    <li key={op.id} className="flex items-start gap-2.5">
                      {op.status === "ok" ? <CheckCircle2 className="size-4 mt-0.5 text-emerald-500 shrink-0" /> : <XCircle className="size-4 mt-0.5 text-destructive shrink-0" />}
                      <div className="min-w-0">
                        <div className="text-sm leading-snug">{op.summary}</div>
                        <div className="text-[11px] text-muted-foreground"><span className="font-mono">{op.tool}</span> · {op.source} · <Timestamp value={op.createdAt} /></div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">لا عمليات مسجّلة بعد.</p>
              )}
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
          <div className="flex items-center gap-2 flex-wrap text-[11px] text-muted-foreground">
            <Origin by={t.createdBy} />
            <span className="rounded-full bg-muted px-2 py-0.5">{typeLabel[t.type]}</span>
            <span className="inline-flex items-center gap-1"><Clock className="size-3" /><Timestamp value={t.createdAt} /></span>
            {t.campaign ? <Link href={`/campaigns/${t.campaignId}`} className="hover:text-primary hover:underline">{t.campaign.name}</Link> : null}
            {t.completedAt ? <span>· انتهت <Timestamp value={t.completedAt} /></span> : null}
          </div>
          <div className="flex items-center gap-0.5">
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
