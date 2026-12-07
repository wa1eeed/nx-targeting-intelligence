import Link from "next/link";
import { ListChecks, Activity, CheckCircle2, XCircle, X, ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/page-header";
import { TaskStatusBadge, PriorityBadge } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import { QuickTask } from "@/components/quick-task";
import { listTasks } from "@/lib/services/tasks";
import { getRecentOperations } from "@/lib/services/stats";
import { getActiveCampaigns } from "@/lib/services/campaigns";
import { cancelTaskAction } from "@/lib/actions/tasks";

export const dynamic = "force-dynamic";

const typeLabel: Record<string, string> = {
  Research: "بحث واستهداف",
  Marketing: "تسويق ومراسلات",
  Followup: "متابعة وتحليل",
  Enrichment: "إثراء بيانات",
  Custom: "مخصص",
};

export default async function TasksPage() {
  const [tasks, ops, campaigns] = await Promise.all([
    listTasks({ take: 60 }),
    getRecentOperations(30),
    getActiveCampaigns(),
  ]);

  return (
    <div>
      <PageHeader
        icon={<ListChecks className="size-5" />}
        title="المهام وسجل العمليات"
        description="كلّف Claude بلغة طبيعية. يقرأ المهام المعلقة عبر MCP عند تشغيل Cowork. يعرض السجل العمليات الفعلية، لا مجرد وصف."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader><CardTitle>تكليف جديد</CardTitle></CardHeader>
            <CardContent>
              <QuickTask campaigns={campaigns.map((c) => ({ id: c.id, name: c.name }))} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ListChecks className="size-4 text-primary" />المهام</CardTitle>
            </CardHeader>
            <CardContent>
              {tasks.length ? (
                <div className="space-y-3">
                  {tasks.map((t) => (
                    <div key={t.id} className="rounded-lg border border-border p-3 hover:border-primary/40 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/tasks/${t.id}`} className="min-w-0 group">
                          <p className="text-sm leading-relaxed group-hover:text-primary transition-colors">{t.instructions}</p>
                          <div className="flex items-center gap-2 mt-2 flex-wrap text-[11px] text-muted-foreground">
                            <span>{typeLabel[t.type]}</span>
                            <span>·</span>
                            <span>{formatDateTime(t.createdAt)}</span>
                            {t.campaign ? <><span>·</span><span>{t.campaign.name}</span></> : null}
                            <span className="inline-flex items-center gap-0.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity">التفاصيل <ArrowLeft className="size-3" /></span>
                          </div>
                          {t.error ? <p className="text-xs text-destructive mt-1 line-clamp-1">خطأ: {t.error}</p> : null}
                        </Link>
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <PriorityBadge priority={t.priority} />
                            <TaskStatusBadge status={t.status} />
                          </div>
                          {(t.status === "Pending" || t.status === "Running") ? (
                            <form action={cancelTaskAction}>
                              <input type="hidden" name="id" value={t.id} />
                              <Button variant="ghost" size="sm" type="submit" className="h-7 text-xs text-muted-foreground">
                                <X className="size-3.5" />إلغاء
                              </Button>
                            </form>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<ListChecks className="size-6" />} title="لا توجد مهام" description="أضف تكليفاً أعلاه ليقرأه Claude في التشغيل التالي." />
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="size-4 text-primary" />سجل العمليات الفعلية</CardTitle>
            </CardHeader>
            <CardContent>
              {ops.length ? (
                <ul className="space-y-3">
                  {ops.map((op) => (
                    <li key={op.id} className="flex items-start gap-2.5">
                      {op.status === "ok" ? (
                        <CheckCircle2 className="size-4 mt-0.5 text-emerald-500 shrink-0" />
                      ) : (
                        <XCircle className="size-4 mt-0.5 text-destructive shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm leading-snug">{op.summary}</div>
                        <div className="text-[11px] text-muted-foreground">
                          <span className="font-mono">{op.tool}</span> · {op.source} · {formatDateTime(op.createdAt)}
                        </div>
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
