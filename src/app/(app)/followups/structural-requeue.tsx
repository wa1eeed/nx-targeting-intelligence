"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { previewStructuralFailuresAction, executeStructuralRequeueAction } from "./requeue-actions";

export type StructuralFailureView = {
  emailId: string; toEmail: string; subject: string; companyName: string | null;
  failureLabelAr: string; nextStepAr: string; blockedReasonAr: string | null;
  attempts: number; requeueCount: number;
};

/**
 * Structural-failure requeue (2026-12-29): messages that never left because
 * of a provider-side cause (unverified domain, bad key, quota). Shows count
 * + Arabic reason per message, requires an explicit two-step confirmation,
 * and reports the exact result. Requeue returns rows to Approved; daily/
 * hourly caps and the send window still govern the actual resend.
 */
export function StructuralRequeue({ initial }: {
  initial: { total: number; requeueable: number; items: StructuralFailureView[] };
}) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ requested: number; requeued: number; skipped: { toEmail: string; reasonAr: string }[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (data.total === 0 && !result) return null;

  const refresh = () => start(async () => {
    try { setData(await previewStructuralFailuresAction()); setError(null); }
    catch { setError("تعذّر تحديث القائمة — حدّث الصفحة وحاول مرة ثانية."); }
  });

  const execute = () => start(async () => {
    try {
      const r = await executeStructuralRequeueAction();
      setResult(r); setConfirming(false); setError(null);
      setData(await previewStructuralFailuresAction());
      router.refresh();
    } catch {
      setError("تعذّرت إعادة الإدراج — ما تغيّر شي. حدّث الصفحة وحاول مرة ثانية.");
      setConfirming(false);
    }
  });

  return (
    <section aria-label="إعادة إدراج الفشل البنيوي" className="mb-5 rounded-[22px] border border-amber-500/40 bg-gradient-to-l from-amber-500/[0.10] to-transparent p-4 shadow-sm sm:p-5">
      <h2 className="flex flex-wrap items-center gap-2 text-base font-extrabold">
        <ShieldAlert className="size-6 shrink-0 text-amber-700 dark:text-amber-300" strokeWidth={1.7} aria-hidden />
        رسائل ما طلعت أصلاً — فشل بنيوي من المزود
        <span className="num rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-extrabold text-amber-800 dark:text-amber-200">
          {data.total} رسالة · {data.requeueable} قابلة لإعادة الإدراج
        </span>
      </h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
        هذي رسائل فشلت قبل ما تطلع (سبب من المزود مثل نطاق إرسال غير موثّق) — العميل ما شاف شي وما انحسبت على حدودك.
        بعد ما تصلّح السبب، إعادة الإدراج ترجعها لطابور الإرسال بنفس نصها، وحدودك اليومية ونافذة الإرسال تبقى حاكمة للإرسال الفعلي.
      </p>

      {result ? (
        <div role="status" className="mt-3 rounded-[18px] border border-emerald-500/40 bg-gradient-to-l from-emerald-500/[0.10] to-transparent px-4 py-3 text-sm leading-relaxed">
          <p className="flex items-center gap-2 font-extrabold">
            <CheckCircle2 className="size-5 text-emerald-600" aria-hidden />
            تمت إعادة إدراج {result.requeued} من {result.requested} رسالة — بترجع لطابور الإرسال ضمن حدودك ونافذتك.
          </p>
          {result.skipped.length ? (
            <ul className="mt-1.5 list-inside list-disc text-[13px] text-muted-foreground">
              {result.skipped.map((s, i) => <li key={i}>تُركت {s.toEmail}: {s.reasonAr}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
      {error ? <p role="alert" className="mt-3 rounded-[18px] bg-destructive/[0.07] px-4 py-3 text-sm text-destructive">{error}</p> : null}

      {data.items.length ? (
        <ul className="mt-3 max-h-72 divide-y divide-border overflow-y-auto rounded-[18px] border border-border bg-card px-4">
          {data.items.map((i) => (
            <li key={i.emailId} className="py-2.5 text-[13px] leading-relaxed">
              <p className="font-bold">
                {i.companyName ?? i.toEmail}
                <span className="ms-2 font-medium text-muted-foreground" dir="ltr">{i.toEmail}</span>
              </p>
              <p className="text-muted-foreground">{i.subject}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2">
                <span className="font-semibold text-amber-800 dark:text-amber-200">{i.failureLabelAr}</span>
                <span className="text-muted-foreground">الخطوة التالية: {i.nextStepAr}</span>
                {i.requeueCount > 0 ? <span className="num text-muted-foreground">أُعيد إدراجها {i.requeueCount} مرة قبل</span> : null}
              </p>
              {i.blockedReasonAr ? (
                <p className="mt-0.5 flex items-center gap-1 font-semibold text-destructive">
                  <AlertTriangle className="size-3.5" aria-hidden />ما تنعاد الحين: {i.blockedReasonAr}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!confirming ? (
          <>
            <Button type="button" disabled={pending || data.requeueable === 0} onClick={() => setConfirming(true)} className="min-h-11">
              <RotateCcw className="size-4" aria-hidden />
              إعادة إدراج {data.requeueable} رسالة
            </Button>
            <Button type="button" variant="ghost" disabled={pending} onClick={refresh} className="min-h-11">تحديث القائمة</Button>
          </>
        ) : (
          <div role="alertdialog" aria-label="تأكيد إعادة الإدراج" className="flex flex-wrap items-center gap-2 rounded-[18px] border border-amber-500/50 bg-card px-3.5 py-2.5">
            <p className="text-sm font-bold">
              متأكد؟ بترجع {data.requeueable} رسالة لطابور الإرسال وبتنرسل ضمن حدودك اليومية ونافذة الإرسال — ما فيه إرسال فوري دفعة واحدة.
            </p>
            <Button type="button" disabled={pending} onClick={execute} className="min-h-11">
              {pending ? "جاري إعادة الإدراج…" : "نعم، أعد إدراجها"}
            </Button>
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirming(false)} className="min-h-11">إلغاء</Button>
          </div>
        )}
      </div>
    </section>
  );
}
