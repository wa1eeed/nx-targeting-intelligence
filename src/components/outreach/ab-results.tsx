"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Trophy, AlertTriangle } from "lucide-react";
import { applyAbWinnerAction } from "@/lib/actions/growth-complete";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Live A/B results per journey step with statistical significance.
 *  Suggested winner (p<0.05) can be applied directly; applying a
 *  non-significant leader needs an explicit force confirmation.
 *  Applying stops the loser for FUTURE messages only. */

type VariantStats = { sent: number; clicked: number; replied: number; clickRate: number; replyRate: number };
export type AbStepResult = {
  stepId: string; stepName: string; abEnabled: boolean; splitPercentB: number;
  verdict: {
    a: VariantStats; b: VariantStats; winner: "A" | "B" | null; suggestedWinner: "A" | "B" | null;
    metric: string; confidencePercent: number; significant: boolean; note: string;
    minPerVariant?: number; sampleSufficient?: boolean;
  };
};

function VariantCard({ label, v, state }: { label: string; v: VariantStats; state: "suggested" | "leading" | null }) {
  return (
    <div className={cn("rounded-xl border p-3", state === "suggested" ? "border-emerald-500/60 bg-emerald-500/[0.06]" : state === "leading" ? "border-amber-500/50 bg-amber-500/[0.04]" : "border-border/70")}>
      <div className="flex flex-wrap items-center gap-2 font-extrabold">
        النسخة {label}
        {state === "suggested" ? <Badge variant="success">فائز مقترح — مؤكد إحصائياً</Badge> : null}
        {state === "leading" ? <Badge variant="warning">متقدمة ظاهرياً — غير مؤكدة</Badge> : null}
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div><dt className="text-xs text-muted-foreground">مرسلة</dt><dd className="text-lg font-extrabold tabular-nums">{v.sent}</dd></div>
        <div><dt className="text-xs text-muted-foreground">نقر</dt><dd className="text-lg font-extrabold tabular-nums">{v.clicked} <span className="text-xs">({v.clickRate}%)</span></dd></div>
        <div><dt className="text-xs text-muted-foreground">رد</dt><dd className="text-lg font-extrabold tabular-nums">{v.replied} <span className="text-xs">({v.replyRate}%)</span></dd></div>
      </dl>
    </div>
  );
}

function StepResult({ campaignId, step }: { campaignId: string; step: AbStepResult }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirmForce, setConfirmForce] = useState<"A" | "B" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const v = step.verdict;

  const apply = (winner: "A" | "B", force: boolean) => start(async () => {
    setMsg(null);
    const fd = new FormData();
    fd.set("campaignId", campaignId); fd.set("stepId", step.stepId); fd.set("winner", winner);
    if (force) fd.set("force", "1");
    try {
      const r: any = await applyAbWinnerAction(fd);
      if (r?.ok === false) setMsg({ ok: false, text: r.error ?? "ما انطبق الفائز." });
      else {
        setMsg({ ok: true, text: `اعتُمدت النسخة ${r.winner} فائزة وأُوقفت النسخة ${r.loserStopped} — الرسائل القادمة بنص الفائز، والقائمة ما تغيرت.` });
        setConfirmForce(null);
        router.refresh();
      }
    } catch { setMsg({ ok: false, text: "تعذّر التطبيق — حدّث الصفحة وحاول مرة ثانية." }); }
  });

  return (
    <div className="rounded-xl border border-border/70 p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-extrabold">{step.stepName}</span>
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-extrabold", step.abEnabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
          {step.abEnabled ? `الاختبار شغال — النسخة B تأخذ ${step.splitPercentB}%` : "الاختبار موقوف"}
        </span>
        <span className="ms-auto text-xs font-bold tabular-nums text-muted-foreground">
          الحكم على {v.metric === "reply" ? "الرد" : "النقر"} · الثقة {v.confidencePercent}%{v.minPerVariant ? ` · حد العينة ${v.minPerVariant}/نسخة` : ""}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <VariantCard label="A" v={v.a} state={v.suggestedWinner === "A" ? "suggested" : v.winner === "A" ? "leading" : null} />
        <VariantCard label="B" v={v.b} state={v.suggestedWinner === "B" ? "suggested" : v.winner === "B" ? "leading" : null} />
      </div>
      <p role="status" className={cn("flex items-start gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold leading-relaxed",
        v.significant ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "bg-muted/50 text-muted-foreground")}>
        {v.significant ? <Trophy className="mt-0.5 size-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />}
        {v.note}
      </p>
      {step.abEnabled ? (
        <div className="flex flex-wrap items-center gap-2">
          {v.suggestedWinner ? (
            <Button type="button" size="sm" className="min-h-11" disabled={pending} onClick={() => apply(v.suggestedWinner!, false)}>
              <Trophy className="size-4" aria-hidden />تطبيق الفائز المقترح ({v.suggestedWinner}) وإيقاف الخاسر
            </Button>
          ) : (
            <>
              <span className="text-xs font-semibold text-muted-foreground">ما فيه فائز مؤكد بعد — الأفضل تكمل جمع الرسائل. التطبيق اليدوي ممكن لكنه قرارك:</span>
              {(["A", "B"] as const).map((w) => confirmForce === w ? (
                <span key={w} className="flex flex-wrap gap-1.5">
                  <Button type="button" size="sm" variant="destructive" className="min-h-11" disabled={pending} onClick={() => apply(w, true)}>
                    نعم، اعتمد {w} رغم عدم التأكد
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => setConfirmForce(null)}>تراجع</Button>
                </span>
              ) : (
                <Button key={w} type="button" size="sm" variant="outline" className="min-h-11" disabled={pending} onClick={() => setConfirmForce(w)}>
                  اعتماد {w} يدوياً
                </Button>
              ))}
            </>
          )}
        </div>
      ) : null}
      {msg ? <p role={msg.ok ? "status" : "alert"} className={cn("rounded-lg px-3 py-2 text-[13px] font-semibold", msg.ok ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "bg-destructive/10 text-destructive")}>{msg.text}</p> : null}
    </div>
  );
}

export function AbResultsLive({ campaignId, steps }: { campaignId: string; steps: AbStepResult[] }) {
  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2 font-bold">
        <FlaskConical className="size-4 text-primary" aria-hidden />
        نتائج اختبار A/B الحية — لكل خطوة
        <span className="text-xs font-semibold text-muted-foreground">مطفأ افتراضياً لكل خطوة، والحكم على الرد أولاً ثم النقر. العينة غير كافية للحكم قبل حد العينة المحسوب لفرق قابل للكشف (200 على الأقل لكل نسخة، وأكثر بكثير عند نسب الرد والنقر الحالية) ودلالة إحصائية 95% — لخطوة «ما انفتحت» احكم بالرد لا بالنقر.</span>
      </div>
      {steps.length ? steps.map((s) => <StepResult key={s.stepId} campaignId={campaignId} step={s} />) : (
        <p className="rounded-xl border border-dashed border-border p-4 text-[13px] leading-relaxed text-muted-foreground">
          ما فيه اختبار A/B شغال ولا نتائج سابقة. فعّله من أي خطوة بريد في محرر المسار — مطفأ افتراضياً،
          ولا يغيّر أي رسالة قائمة، والنتائج تظهر هنا أول ما تطلع رسائل النسختين.
        </p>
      )}
    </div>
  );
}
