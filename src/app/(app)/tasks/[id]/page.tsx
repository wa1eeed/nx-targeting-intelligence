import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  ListChecks,
  Target,
  Megaphone,
  Clock,
  CheckCircle2,
  XCircle,
  FileJson,
  Activity as ActivityIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { TaskStatusBadge, priorityLabel } from "@/lib/labels";
import { opportunityDisplayName, companyContextLine } from "@/lib/opportunity-display";
import { Timestamp } from "@/components/ui/timestamp";
import { getTask } from "@/lib/services/tasks";
import { RetryTask, RecoverStuckTask } from "../task-actions";

export const dynamic = "force-dynamic";

const typeLabel: Record<string, string> = {
  Research: "بحث عن عملاء محتملين",
  Marketing: "كتابة وإرسال رسائل",
  Followup: "متابعة وقراءة نتائج",
  Enrichment: "تكملة بيانات العملاء المحتملين",
  Custom: "مخصص",
};

function fmtDuration(from?: Date | null, to?: Date | null): string | null {
  if (!from || !to) return null;
  const ms = new Date(to).getTime() - new Date(from).getTime();
  if (ms < 0) return null;
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec} ثانية`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  if (min < 60) return rem ? `${min} د ${rem} ث` : `${min} دقيقة`;
  const h = Math.floor(min / 60);
  return `${h} س ${min % 60} د`;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-left">{children}</span>
    </div>
  );
}

export default async function TaskDetail({ params }: { params: { id: string } }) {
  const t = await getTask(params.id);
  if (!t) notFound();

  const duration = fmtDuration(t.startedAt, t.completedAt);
  const resultStr = t.result ? JSON.stringify(t.result, null, 2) : null;

  return (
    <div className="animate-in">
      {/* ترويسة بتدرج أخضر مزرق — مستلهمة من Figma، نفس العناصر */}
      <section className="mb-5 overflow-hidden rounded-[22px] bg-gradient-to-l from-[#046077] via-[#075a72] to-[#0b3556] p-5 text-white shadow-md sm:p-7" aria-label="المهمة">
        <Link href="/tasks" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-white/85 transition-colors hover:text-white">
          <ArrowRight className="size-4" aria-hidden />
          ارجع للمهام
        </Link>
        <div className="[&_h1]:text-white [&_p]:text-white/85 [&_.bg-accent]:bg-transparent [&_.bg-accent]:text-white [&_.mb-5]:mb-0">
          <PageHeader
            icon={<ListChecks className="size-5" />}
            title="المهمة"
            description={undefined}
          />
        </div>
      </section>

      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-4 py-3 shadow-sm">
        <TaskStatusBadge status={t.status} />
        <span className="text-[13px] text-muted-foreground">{typeLabel[t.type] ?? t.type} · أولوية {priorityLabel[t.priority] ?? t.priority}</span>
        {t.status === "Failed" || t.status === "Cancelled" ? <RetryTask id={t.id} /> : null}
        {t.status === "Running" && t.claimExpiresAt && new Date(t.claimExpiresAt) < new Date() ? <RecoverStuckTask id={t.id} /> : null}
        {t.campaign ? (
          <Link href={`/campaigns/${t.campaignId}`} className="inline-flex min-h-11 items-center gap-1 text-[13px] font-bold text-[#046077] hover:underline">
            <Megaphone className="size-3.5" aria-hidden />{t.campaign.name}
          </Link>
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="rounded-[22px] shadow-sm">
            <CardHeader><CardTitle className="flex items-center gap-2"><ListChecks className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />التكليف</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{t.instructions}</p>
            </CardContent>
          </Card>

          {t.error ? (
            <Card className="rounded-[22px] shadow-sm border-destructive/40">
              <CardHeader><CardTitle className="flex items-center gap-2 text-destructive"><XCircle className="size-6 shrink-0" strokeWidth={1.7} aria-hidden />وش الخطأ</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-destructive leading-relaxed whitespace-pre-wrap">{t.error}</p></CardContent>
            </Card>
          ) : null}

          {resultStr ? (
            <Card className="rounded-[22px] shadow-sm">
              <CardHeader><CardTitle className="flex items-center gap-2"><FileJson className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />النتيجة</CardTitle></CardHeader>
              <CardContent>
                <pre dir="ltr" className="overflow-x-auto rounded-[18px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent p-4 text-[13px] leading-relaxed">{resultStr}</pre>
              </CardContent>
            </Card>
          ) : null}

          <Card className="rounded-[22px] shadow-sm">
            <CardHeader><CardTitle className="flex items-center gap-2"><ActivityIcon className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />العمليات المسجلة</CardTitle></CardHeader>
            <CardContent>
              {t.logs.length ? (
                <ul className="space-y-3">
                  {t.logs.map((op) => (
                    <li key={op.id} className="flex items-start gap-2.5">
                      {op.status === "ok" ? (
                        <CheckCircle2 className="size-4 mt-0.5 text-emerald-500 shrink-0" />
                      ) : (
                        <XCircle className="size-4 mt-0.5 text-destructive shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm leading-snug">{op.summary}</div>
                        <div className="text-xs text-muted-foreground">
                          <Timestamp value={op.createdAt} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">ما فيه عمليات مرتبطة بهذي المهمة بعد.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="rounded-[22px] shadow-sm">
            <CardHeader><CardTitle className="flex items-center gap-2"><Clock className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />الأوقات</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border/60">
              <Row label="أُنشئت"><Timestamp value={t.createdAt} mode="datetime" /></Row>
              <Row label="بدأ التنفيذ">{t.startedAt ? <Timestamp value={t.startedAt} /> : "—"}</Row>
              <Row label="اكتمل">{t.completedAt ? <Timestamp value={t.completedAt} /> : "—"}</Row>
              <Row label="المدة">{duration ?? "—"}</Row>
              <Row label="المصدر">{t.createdBy === "mcp" ? "الذكاء الاصطناعي" : t.createdBy === "system" ? "المسار آلياً" : "أنت"}</Row>
            </CardContent>
          </Card>

          {t.opportunity ? (
            <Card className="rounded-[22px] shadow-sm">
              <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />الفرصة</CardTitle></CardHeader>
              <CardContent>
                <Link href={`/opportunities/${t.opportunity.id}`} className="-mx-2 block rounded-[16px] px-3 py-2.5 transition-colors hover:bg-[#046077]/[0.05]">
                  <div className="text-sm font-medium">{opportunityDisplayName(t.opportunity as any)}</div>
                  <div className="text-xs text-muted-foreground">{companyContextLine(t.opportunity.company as any)}</div>
                </Link>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
