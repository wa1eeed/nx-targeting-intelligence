import Link from "next/link";
import { AlertTriangle, ArrowDownWideNarrow, CalendarClock, CheckCircle2, Hourglass, ListOrdered, Recycle, Undo2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PriorityBadge, TaskStatusBadge } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { CancelTask, DeleteTask, RecoverStuckTask, RetryTask } from "./task-actions";

/**
 * Queue triage (2026-12-29): «مهام اليوم» ranked by an explicit, visible score
 * (status urgency → priority → waiting age), each row stating WHY it is there
 * and its due/waiting state, plus a cleanup panel whose rules are printed on
 * the page. Backend limits honoured honestly: Task has no dueAt/archivedAt,
 * so "due" = waiting age / claim expiry, and archiving uses the reversible
 * Cancel→Retry path; deleting finished tasks is labelled irreversible.
 */

export type TriageTask = {
  id: string;
  instructions: string;
  type: string;
  priority: string;
  status: string;
  createdAt: Date | string;
  completedAt?: Date | string | null;
  claimExpiresAt?: Date | string | null;
  error?: string | null;
  campaignId?: string | null;
  campaign?: { name: string } | null;
};

const PRIORITY_WEIGHT: Record<string, number> = { Urgent: 40, High: 30, Medium: 20, Low: 10 };
const DAY = 86400000;

export function ageDays(t: TriageTask, now = new Date()) {
  return Math.max(0, (now.getTime() - new Date(t.createdAt).getTime()) / DAY);
}

export function isStuck(t: TriageTask, now = new Date()) {
  return t.status === "Running" && !!t.claimExpiresAt && new Date(t.claimExpiresAt) < now;
}

/** Explicit ranking score — printed in the UI so the order is never a mystery. */
export function triageScore(t: TriageTask, now = new Date()) {
  let score = PRIORITY_WEIGHT[t.priority] ?? 20;
  if (t.status === "Failed") score += 1000;
  else if (isStuck(t, now)) score += 900;
  else if (t.status === "Running") score += 100;
  score += Math.min(60, Math.floor(ageDays(t, now)) * 5); // older waiting climbs, capped
  return score;
}

export function triageReason(t: TriageTask, now = new Date()): string {
  const days = Math.floor(ageDays(t, now));
  if (t.status === "Failed") return "فشلت وتحتاج قرارك: إعادة محاولة أو حذف";
  if (isStuck(t, now)) return "عالقة: انتهى حجز تنفيذها وما رجعت للطابور";
  if (t.status === "Running") return "قيد التنفيذ الآن — لا تتدخل إلا إذا علقت";
  if (t.priority === "Urgent") return "أولوية عاجلة ومعلقة";
  if (days >= 7) return `معلقة من ${days} يوم — طال انتظارها`;
  if (days >= 2) return `معلقة من ${days} أيام`;
  if (t.priority === "High") return "أولوية عالية ومعلقة";
  return "معلقة وتنتظر جولة الذكاء الاصطناعي الجاية";
}

export function dueLabel(t: TriageTask, now = new Date()): string {
  const hours = Math.floor((now.getTime() - new Date(t.createdAt).getTime()) / 3600000);
  if (t.status === "Completed" || t.status === "Cancelled") {
    return t.completedAt ? `انتهت من ${Math.max(0, Math.floor((now.getTime() - new Date(t.completedAt).getTime()) / DAY))} يوم` : "منتهية";
  }
  if (isStuck(t, now)) return "حجزها منتهي — مستحقة الاسترجاع الآن";
  if (t.status === "Running") return "تنفذ الآن";
  if (hours < 1) return "وصلت قبل أقل من ساعة";
  if (hours < 24) return `منتظرة من ${hours} ساعة`;
  return `منتظرة من ${Math.floor(hours / 24)} يوم`;
}

export const SORTS = [
  { key: "priority", label: "الأولوية ثم الأقدم" },
  { key: "oldest", label: "الأقدم أولاً" },
  { key: "newest", label: "الأحدث أولاً" },
] as const;
export type SortKey = (typeof SORTS)[number]["key"];

export function sortTasks<T extends TriageTask>(items: T[], sort: SortKey, now = new Date()): T[] {
  const byDate = (a: T, b: T) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  const copy = [...items];
  if (sort === "oldest") copy.sort(byDate);
  else if (sort === "newest") copy.sort((a, b) => byDate(b, a));
  else copy.sort((a, b) => triageScore(b, now) - triageScore(a, now) || byDate(a, b));
  return copy;
}

function RowActions({ t }: { t: TriageTask }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-0.5">
      {t.status === "Failed" || t.status === "Cancelled" ? <RetryTask id={t.id} /> : null}
      {isStuck(t) ? <RecoverStuckTask id={t.id} /> : null}
      {t.status === "Pending" || t.status === "Running" ? <CancelTask id={t.id} /> : null}
    </div>
  );
}

export function TodayQueue({ tasks, totalOpen }: { tasks: TriageTask[]; totalOpen: number }) {
  const now = new Date();
  const ranked = sortTasks(tasks.filter((t) => ["Pending", "Running", "Failed"].includes(t.status)), "priority", now).slice(0, 10);
  return (
    <Card className="mb-5">
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center gap-2">
          <ListOrdered className="size-4 text-primary" aria-hidden />
          مهام اليوم — مرتبة بالأولوية
          <span className="num text-xs font-medium text-muted-foreground">
            (يعرض {ranked.length} من {totalOpen} مفتوحة)
          </span>
        </CardTitle>
        <p className="flex items-start gap-1.5 text-[13px] leading-relaxed text-muted-foreground">
          <ArrowDownWideNarrow className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          ترتيب الفرز ظاهر: الفاشلة أولاً، ثم العالقة، ثم قيد التنفيذ، ثم الأولوية، ويصعد الأقدم انتظاراً.
          ما فيه حقل «تاريخ استحقاق» للمهمة في النظام بعد، فالاستحقاق هنا = مدة الانتظار أو انتهاء حجز التنفيذ.
        </p>
      </CardHeader>
      <CardContent className="pt-0">
        {ranked.length ? (
          <ol className="divide-y divide-border">
            {ranked.map((t, i) => (
              <li key={t.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span aria-hidden className="num mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[13px] font-extrabold text-primary">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/tasks/${t.id}`} className="line-clamp-2 text-sm font-medium leading-relaxed hover:text-primary">
                    {t.instructions}
                  </Link>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className={`inline-flex items-center gap-1 font-semibold ${t.status === "Failed" || isStuck(t, now) ? "text-destructive" : "text-foreground"}`}>
                      {t.status === "Failed" || isStuck(t, now) ? <AlertTriangle className="size-3.5" aria-hidden /> : <Hourglass className="size-3.5" aria-hidden />}
                      {triageReason(t, now)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="size-3.5" aria-hidden />{dueLabel(t, now)}
                    </span>
                    <span>أُنشئت <Timestamp value={t.createdAt} /></span>
                    {t.campaign ? (
                      <Link href={`/campaigns/${t.campaignId}`} className="font-medium hover:text-primary hover:underline">{t.campaign.name}</Link>
                    ) : null}
                  </div>
                  {t.error ? <p className="mt-1.5 line-clamp-2 text-[13px] text-destructive">خطأ: {t.error}</p> : null}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <PriorityBadge priority={t.priority} />
                    <TaskStatusBadge status={t.status} />
                  </div>
                  <RowActions t={t} />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="rounded-xl bg-muted/40 px-4 py-5 text-center">
            <CheckCircle2 className="mx-auto size-6 text-emerald-600" aria-hidden />
            <p className="mt-2 text-sm font-bold">ما فيه مهام مفتوحة اليوم</p>
            <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-muted-foreground">
              الخطوة التالية: أضف تكليفاً جديداً من «اطلب شغل جديد» تحت، أو راجِع «المتابعة والمواعيد» لوش بيطلع للعملاء.
            </p>
            <Link href="/followups" className="mt-2 inline-flex min-h-11 items-center px-2 text-sm font-bold text-primary hover:underline">
              افتح المتابعة والمواعيد
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export type CleanupCandidate = { task: TriageTask; rule: string; reversible: boolean };

export function cleanupCandidates(tasks: TriageTask[], now = new Date()): CleanupCandidate[] {
  const out: CleanupCandidate[] = [];
  for (const t of tasks) {
    const days = Math.floor(ageDays(t, now));
    if (t.status === "Pending" && days >= 7)
      out.push({ task: t, rule: `معلقة من ${days} يوم (القاعدة: 7 أيام فأكثر) — الإلغاء قابل للتراجع بزر إعادة المحاولة`, reversible: true });
    else if (t.status === "Failed" && days >= 14)
      out.push({ task: t, rule: `فاشلة من ${days} يوم (القاعدة: 14 يوماً فأكثر) — أعد المحاولة أو احذفها`, reversible: true });
    else if ((t.status === "Completed" || t.status === "Cancelled") && t.completedAt &&
      (now.getTime() - new Date(t.completedAt).getTime()) / DAY >= 30)
      out.push({ task: t, rule: "منتهية من 30 يوماً فأكثر (القاعدة: 30 يوماً) — الحذف نهائي وما يتراجع", reversible: false });
  }
  return out.slice(0, 15);
}

export function CleanupPanel({ candidates, scanned }: { candidates: CleanupCandidate[]; scanned: number }) {
  return (
    <Card className="mb-5">
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center gap-2">
          <Recycle className="size-4 text-primary" aria-hidden />
          تنظيف الطابور — قواعد ظاهرة، وكل قرار بيدك
          <span className="num text-xs font-medium text-muted-foreground">({candidates.length} مرشحة من {scanned} مفحوصة)</span>
        </CardTitle>
        <ul className="list-inside list-disc space-y-0.5 text-[13px] leading-relaxed text-muted-foreground">
          <li>معلقة 7 أيام فأكثر: اقتراح إلغاء — <b className="text-foreground">قابل للتراجع</b> (الملغاة ترجع بزر «إعادة محاولة»).</li>
          <li>فاشلة 14 يوماً فأكثر: إعادة محاولة أو حذف.</li>
          <li>منتهية 30 يوماً فأكثر: حذف فقط — <b className="text-foreground">نهائي وما يتراجع</b>، لأن النظام ما فيه أرشفة مهام بعد.</li>
          <li>ما ينحذف ولا يتلغى شي تلقائياً أبداً؛ هذي قائمة اقتراحات بس.</li>
        </ul>
      </CardHeader>
      <CardContent className="pt-0">
        {candidates.length ? (
          <ul className="divide-y divide-border">
            {candidates.map(({ task: t, rule, reversible }) => (
              <li key={t.id} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-64">
                  <Link href={`/tasks/${t.id}`} className="line-clamp-1 text-sm font-medium hover:text-primary">{t.instructions}</Link>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    {reversible ? <Undo2 className="size-3.5 shrink-0" aria-hidden /> : <AlertTriangle className="size-3.5 shrink-0 text-destructive" aria-hidden />}
                    {rule}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <TaskStatusBadge status={t.status} />
                  {t.status === "Pending" ? <CancelTask id={t.id} /> : null}
                  {t.status === "Failed" ? <RetryTask id={t.id} /> : null}
                  <DeleteTask id={t.id} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-muted/40 px-4 py-4 text-[13px] leading-relaxed text-muted-foreground">
            الطابور نظيف حسب القواعد فوق — ما فيه قديم يستاهل أرشفة أو حذف الحين. الخطوة التالية: ركّز على «مهام اليوم» فوق.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
