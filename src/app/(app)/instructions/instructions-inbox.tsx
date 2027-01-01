"use client";
import { useState } from "react";
import { Plus, Trash2, Check, X, Inbox, BookCheck, Undo2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { saveLearningsAction } from "@/lib/actions/settings";
import { formatDateTime } from "@/lib/utils";
import { normalizeLessons, type Lesson } from "@/lib/lessons";

/**
 * تعليمات واردة — معالج التطوير الذكي (owner 2027-01-01): ليست إعدادات،
 * بل صندوق وارد: الذكاء يقترح تعليمة من نتيجة حقيقية بمصدرها، تنتظر
 * قرار المالك هنا، والمعتمدة تدخل «قواعد الرسائل والإرسال» وسياق عمل
 * الذكاء. التحكم بالمعتمدة (تعديل/إلغاء اعتماد) من نفس الصفحة تحت.
 */
export function InstructionsInbox({ initial }: { initial: unknown[] }) {
  const [list, setList] = useState<Lesson[]>(() => normalizeLessons(initial));
  const pending = list.map((l, i) => ({ l, i })).filter(({ l }) => l.status === "pending");
  const approved = list.map((l, i) => ({ l, i })).filter(({ l }) => l.status === "approved");
  const rejected = list.map((l, i) => ({ l, i })).filter(({ l }) => l.status === "rejected");
  const setStatus = (i: number, status: Lesson["status"]) =>
    setList((x) => x.map((y, j) => (j === i ? { ...y, status } : y)));
  const setNote = (i: number, note: string) =>
    setList((x) => x.map((y, j) => (j === i ? { ...y, note } : y)));
  const remove = (i: number) => setList((x) => x.filter((_, j) => j !== i));

  const meta = (l: Lesson) => (
    <span className="text-[13px] text-muted-foreground">
      {l.source ? <>المصدر: {l.source} · </> : <>بدون مصدر مسجل · </>}
      <span dir="ltr" className="tabular-nums">{formatDateTime(l.at)}</span>
      {l.confidence !== null ? <> · ثقة المقترح {l.confidence}%</> : null}
    </span>
  );

  return (
    <form action={saveLearningsAction} className="space-y-8">
      <input type="hidden" name="learnings" value={JSON.stringify(list)} />

      {/* ── صندوق الوارد: تنتظر قرارك ── */}
      <section aria-label="تعليمات تنتظر قرارك" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Inbox className="size-5 text-primary" />
          <h2 className="text-base font-extrabold">تنتظر قرارك</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold tabular-nums ${pending.length ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-muted text-muted-foreground"}`}>
            {pending.length}
          </span>
        </div>

        {pending.length ? pending.map(({ l, i }) => (
          <article key={i} className="space-y-3 rounded-2xl border border-r-4 border-border/70 border-r-amber-500 bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="warning">مقترحة — ما تنطبق إلا باعتمادك</Badge>
              {meta(l)}
            </div>
            <Textarea value={l.note} rows={2} dir="auto" aria-label="نص التعليمة المقترحة"
              onChange={(e) => setNote(i, e.target.value)} />
            {l.context ? <p className="text-[13px] leading-relaxed text-muted-foreground">السياق: {l.context}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="min-h-11" onClick={() => setStatus(i, "approved")}>
                <Check className="size-4" />اعتماد التعليمة
              </Button>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setStatus(i, "rejected")}>
                <X className="size-4" />رفض
              </Button>
              <Button type="button" variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10" onClick={() => remove(i)}>
                <Trash2 className="size-4" />حذف
              </Button>
            </div>
          </article>
        )) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
              <Inbox className="size-7" />
            </div>
            <h3 className="text-[15px] font-extrabold">لا يوجد تعليمات تحتاج قرارك حالياً</h3>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground text-pretty">
              في حال وصول مقترحات وتعليمات تحسين جديدة ستظهر هنا
            </p>
          </div>
        )}
      </section>

      {/* ── المعتمدة: وين راحت وكيف تتحكم فيها ── */}
      <section aria-label="التعليمات المعتمدة" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <BookCheck className="size-5 text-primary" />
          <h2 className="text-base font-extrabold">تعليمات معتمدة</h2>
          <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[13px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            {approved.length}
          </span>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          التعليمة اللي تعتمدها تدخل <b className="text-foreground">قواعد الرسائل والإرسال</b> ويقرأها
          الذكاء الاصطناعي قبل اختيار العملاء المحتملين وكتابة أي رسالة، فتمشي على كل حملاتك الجاية.
          تعديلها أو إلغاء اعتمادها من هنا مباشرة، ويوقف تأثيرها فور الحفظ.
        </p>

        {approved.length ? approved.map(({ l, i }) => (
          <article key={i} className="space-y-3 rounded-2xl border border-r-4 border-border/70 border-r-emerald-500 bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">معتمدة — تنطبق</Badge>
              {meta(l)}
            </div>
            <Textarea value={l.note} rows={2} dir="auto" aria-label="نص التعليمة المعتمدة"
              onChange={(e) => setNote(i, e.target.value)} />
            {l.context ? <p className="text-[13px] leading-relaxed text-muted-foreground">السياق: {l.context}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setStatus(i, "rejected")}>
                <Undo2 className="size-4" />إلغاء الاعتماد
              </Button>
              <Button type="button" variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10" onClick={() => remove(i)}>
                <Trash2 className="size-4" />حذف
              </Button>
            </div>
          </article>
        )) : (
          <p className="rounded-2xl border border-dashed border-border bg-card p-5 text-center text-sm text-muted-foreground">
            ما فيه تعليمات معتمدة بعد. أول تعليمة تعتمدها من الصندوق فوق بتظهر هنا وتمشي على حملاتك.
          </p>
        )}

        {rejected.length ? (
          <details className="rounded-2xl border border-border/70 bg-card p-4">
            <summary className="min-h-11 cursor-pointer text-sm font-bold">
              مرفوضة ({rejected.length}) — ما تنطبق، محفوظة للسجل
            </summary>
            <div className="mt-3 space-y-3">
              {rejected.map(({ l, i }) => (
                <article key={i} className="space-y-2 rounded-xl border border-r-4 border-border/70 border-r-red-400 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="danger">مرفوضة</Badge>
                    {meta(l)}
                  </div>
                  <p className="text-sm leading-relaxed" dir="auto">{l.note}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" className="min-h-11" onClick={() => setStatus(i, "approved")}>
                      <Check className="size-4" />اعتمادها الآن
                    </Button>
                    <Button type="button" variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10" onClick={() => remove(i)}>
                      <Trash2 className="size-4" />حذف
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </details>
        ) : null}
      </section>

      <div className="sticky bottom-20 flex flex-wrap gap-2 rounded-2xl border border-border/70 bg-card/95 p-3 shadow-sm backdrop-blur md:bottom-4">
        <Button type="submit" className="min-h-11">
          <Sparkles className="size-4" />حفظ قراراتي ({list.length})
        </Button>
        <Button type="button" variant="outline" className="min-h-11"
          onClick={() => setList((l) => [{ note: "", context: null, at: new Date().toISOString(), source: "أضافها المالك", confidence: null, status: "approved" }, ...l])}>
          <Plus className="size-4" />تعليمة مني
        </Button>
      </div>
    </form>
  );
}
