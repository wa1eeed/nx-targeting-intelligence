"use client";
import { useState } from "react";
import { Plus, Trash2, Check, X, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { saveLearningsAction } from "@/lib/actions/settings";
import { formatDateTime } from "@/lib/utils";
import { normalizeLessons, type Lesson } from "@/lib/lessons";

/**
 * تعليمات معتمدة: الذكاء يقترح تعليمة من نتيجة حقيقية مع مصدرها،
 * وما تنطبق على أي حملة إلا باعتماد المالك. المعتمدة بس توصل لسياق الشغل.
 * (Reference email templates UI removed 2027-01-01; data dormant, journey-step
 * templates inside each campaign are the sending templates.)
 */
const STATUS: Record<Lesson["status"], { label: string; variant: "success" | "warning" | "danger"; accent: string }> = {
  approved: { label: "معتمدة — تنطبق", variant: "success", accent: "border-r-emerald-500" },
  pending: { label: "مقترحة — تنتظر قرارك", variant: "warning", accent: "border-r-amber-500" },
  rejected: { label: "مرفوضة — ما تنطبق", variant: "danger", accent: "border-r-red-400" },
};

export function LessonsEditor({ initial }: { initial: unknown[] }) {
  const [list, setList] = useState<Lesson[]>(() => normalizeLessons(initial));
  const pending = list.filter((l) => l.status === "pending").length;
  const approved = list.filter((l) => l.status === "approved").length;
  const order: Record<Lesson["status"], number> = { pending: 0, approved: 1, rejected: 2 };
  const shown = list.map((l, i) => ({ l, i })).sort((a, b) => order[a.l.status] - order[b.l.status]);
  const setStatus = (i: number, status: Lesson["status"]) =>
    setList((x) => x.map((y, j) => (j === i ? { ...y, status } : y)));
  return (
    <form action={saveLearningsAction} className="space-y-4">
      <input type="hidden" name="learnings" value={JSON.stringify(list)} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          <Lightbulb className="mb-0.5 ml-1 inline size-4 text-primary" />
          تعليمة وحدة من نتيجة حقيقية: الذكاء يقترحها بمصدرها، واعتمادك يخليها تمشي على كل حملاتك الجاية.
        </p>
        <div className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-amber-700 dark:text-amber-300">مقترحة {pending}</span>
          <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">معتمدة {approved}</span>
        </div>
      </div>
      {shown.length ? shown.map(({ l, i }) => (
        <div key={i} className={`space-y-2.5 rounded-2xl border border-r-4 border-border/70 bg-background/60 p-4 ${STATUS[l.status].accent}`}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS[l.status].variant}>{STATUS[l.status].label}</Badge>
            <span className="text-[13px] text-muted-foreground">
              {l.source ? <>المصدر: {l.source} · </> : <>بدون مصدر مسجل · </>}
              <span dir="ltr" className="tabular-nums">{formatDateTime(l.at)}</span>
              {l.confidence !== null ? <> · ثقة المقترح {l.confidence}%</> : null}
            </span>
          </div>
          <Textarea value={l.note} rows={2} dir="auto" aria-label="نص التعليمة"
            onChange={(e) => setList((x) => x.map((y, j) => (j === i ? { ...y, note: e.target.value } : y)))} />
          {l.context ? <p className="text-[13px] text-muted-foreground">السياق: {l.context}</p> : null}
          <div className="flex flex-wrap gap-2">
            {l.status !== "approved" ? (
              <Button type="button" className="min-h-11" onClick={() => setStatus(i, "approved")}>
                <Check className="size-4" />اعتماد التعليمة
              </Button>
            ) : null}
            {l.status !== "rejected" ? (
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setStatus(i, "rejected")}>
                <X className="size-4" />رفض
              </Button>
            ) : null}
            <Button type="button" variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10"
              onClick={() => setList((x) => x.filter((_, j) => j !== i))}>
              <Trash2 className="size-4" />حذف
            </Button>
          </div>
        </div>
      )) : (
        <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
          لا تعليمات بعد. إذا طلعت نتيجة تستاهل، الذكاء بيقترح تعليمة بمصدرها هنا وتنتظر اعتمادك.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11">حفظ التعليمات وقراراتي ({list.length})</Button>
        <Button type="button" variant="outline" className="min-h-11"
          onClick={() => setList((l) => [{ note: "", context: null, at: new Date().toISOString(), source: "أضافها المالك", confidence: null, status: "approved" }, ...l])}>
          <Plus className="size-4" />تعليمة مني
        </Button>
      </div>
    </form>
  );
}
