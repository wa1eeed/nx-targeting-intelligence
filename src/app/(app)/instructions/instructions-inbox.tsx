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
          <Inbox className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />
          <h2 className="text-base font-extrabold">تنتظر قرارك</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold tabular-nums ${pending.length ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-muted text-muted-foreground"}`}>
            {pending.length}
          </span>
        </div>

        {pending.length ? pending.map(({ l, i }) => (
          <article key={i} className="space-y-3 rounded-[22px] border border-r-4 border-border border-r-amber-500 bg-gradient-to-l from-amber-500/[0.05] to-transparent p-4 shadow-sm transition-colors hover:border-primary/30 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="warning">مقترحة — ما تنطبق إلا باعتمادك</Badge>
              {meta(l)}
            </div>
            <Textarea value={l.note} rows={2} dir="auto" aria-label="نص التعليمة المقترحة"
              onChange={(e) => setNote(i, e.target.value)} />
            {l.context ? <p className="text-[13px] leading-relaxed text-muted-foreground">السياق: {l.context}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="min-h-11 rounded-[16px] bg-gradient-to-l from-[#046077] to-[#0b3556] font-bold text-white shadow-sm transition hover:opacity-90" onClick={() => setStatus(i, "approved")}>
                <Check className="size-4" />اعتماد التعليمة
              </Button>
              <Button type="button" variant="outline" className="min-h-11 rounded-[16px] shadow-sm" onClick={() => setStatus(i, "rejected")}>
                <X className="size-4" />رفض
              </Button>
              <Button type="button" variant="ghost" className="min-h-11 rounded-[16px] text-destructive hover:bg-destructive/10" onClick={() => remove(i)}>
                <Trash2 className="size-4" />حذف
              </Button>
            </div>
          </article>
        )) : (
          <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-border bg-gradient-to-b from-[#046077]/[0.05] to-transparent px-6 py-12 text-center shadow-sm">
            <Inbox className="mb-3 size-10 text-[#046077]" strokeWidth={1.7} aria-hidden />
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
          <BookCheck className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />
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
          <article key={i} className="space-y-3 rounded-[22px] border border-r-4 border-border border-r-emerald-500 bg-gradient-to-l from-emerald-500/[0.05] to-transparent p-4 shadow-sm transition-colors hover:border-primary/30 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">معتمدة — تنطبق</Badge>
              {meta(l)}
            </div>
            <Textarea value={l.note} rows={2} dir="auto" aria-label="نص التعليمة المعتمدة"
              onChange={(e) => setNote(i, e.target.value)} />
            {l.context ? <p className="text-[13px] leading-relaxed text-muted-foreground">السياق: {l.context}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="min-h-11 rounded-[16px] shadow-sm" onClick={() => setStatus(i, "rejected")}>
                <Undo2 className="size-4" />إلغاء الاعتماد
              </Button>
              <Button type="button" variant="ghost" className="min-h-11 rounded-[16px] text-destructive hover:bg-destructive/10" onClick={() => remove(i)}>
                <Trash2 className="size-4" />حذف
              </Button>
            </div>
          </article>
        )) : (
          <p className="rounded-[22px] border border-dashed border-border bg-gradient-to-b from-[#046077]/[0.05] to-transparent p-5 text-center text-sm text-muted-foreground shadow-sm">
            ما فيه تعليمات معتمدة بعد. أول تعليمة تعتمدها من الصندوق فوق بتظهر هنا وتمشي على حملاتك.
          </p>
        )}

        {rejected.length ? (
          <details className="rounded-[22px] border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/30">
            <summary className="min-h-11 cursor-pointer text-sm font-bold">
              مرفوضة ({rejected.length}) — ما تنطبق، محفوظة للسجل
            </summary>
            <div className="mt-3 space-y-3">
              {rejected.map(({ l, i }) => (
                <article key={i} className="space-y-2 rounded-[18px] border border-r-4 border-border border-r-red-400 bg-gradient-to-l from-red-500/[0.04] to-transparent p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="danger">مرفوضة</Badge>
                    {meta(l)}
                  </div>
                  <p className="text-sm leading-relaxed" dir="auto">{l.note}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" className="min-h-11 rounded-[16px] bg-gradient-to-l from-[#046077] to-[#0b3556] font-bold text-white shadow-sm transition hover:opacity-90" onClick={() => setStatus(i, "approved")}>
                      <Check className="size-4" />اعتمادها الآن
                    </Button>
                    <Button type="button" variant="ghost" className="min-h-11 rounded-[16px] text-destructive hover:bg-destructive/10" onClick={() => remove(i)}>
                      <Trash2 className="size-4" />حذف
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </details>
        ) : null}
      </section>

      <div className="sticky bottom-20 flex flex-wrap gap-2 rounded-[22px] border border-border bg-card/95 p-3 shadow-md backdrop-blur md:bottom-4">
        <Button type="submit" className="min-h-11 rounded-[16px] bg-gradient-to-l from-[#046077] to-[#0b3556] px-5 font-bold text-white shadow-sm transition hover:opacity-90">
          <Sparkles className="size-4" />حفظ قراراتي ({list.length})
        </Button>
        <Button type="button" variant="outline" className="min-h-11 rounded-[16px] shadow-sm"
          onClick={() => setList((l) => [{ note: "", context: null, at: new Date().toISOString(), source: "أضافها المالك", confidence: null, status: "approved" }, ...l])}>
          <Plus className="size-4" />تعليمة مني
        </Button>
      </div>
    </form>
  );
}
