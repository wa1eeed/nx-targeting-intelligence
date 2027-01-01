"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, FlaskConical, SearchCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { previewTagTestDataAction, applyTagTestDataAction } from "./test-data-actions";

type TagResult = { taggedCount: number; tagged: { companyId: string; name: string; reason: string }[]; ownerEmailsChecked: number };

const REASON_AR = (r: string) =>
  r.startsWith("auto:owner_reply") ? "رد وارد من بريدك المعروف"
  : r.includes("owner") ? "فيها بريدك المعروف"
  : r.includes("name") || r.includes("اختبار") || r.includes("test") ? "اسمها يقول اختبار/test"
  : r;

/**
 * Test-data tagging in settings (2026-12-29): preview first (dryRun, writes
 * nothing), then apply on explicit confirmation. Tagged companies leave
 * stats/queues by default, nothing is deleted, and the followups hot
 * section has a «عرض بيانات الاختبار» toggle to see them when needed.
 */
export function TestDataPanel() {
  const [preview, setPreview] = useState<TagResult | null>(null);
  const [applied, setApplied] = useState<TagResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const runPreview = () => start(async () => {
    try { setPreview(await previewTagTestDataAction()); setApplied(null); setError(null); }
    catch { setError("تعذّرت المعاينة — ما انكتب شي. حدّث الصفحة وحاول مرة ثانية."); }
  });
  const runApply = () => start(async () => {
    try {
      const r = await applyTagTestDataAction();
      setApplied(r); setPreview(null); setError(null);
    } catch { setError("تعذّر التطبيق — حدّث الصفحة وحاول مرة ثانية."); }
  });

  const list = (r: TagResult) => r.tagged.length ? (
    <ul className="mt-2 max-h-56 divide-y divide-border overflow-y-auto rounded-[18px] border border-border bg-card px-4">
      {r.tagged.map((t) => (
        <li key={t.companyId} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-[13px]">
          <span className="font-bold">{t.name}</span>
          <span className="text-muted-foreground">{REASON_AR(t.reason)}</span>
        </li>
      ))}
    </ul>
  ) : null;

  return (
    <div className="mb-4 rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.06] to-transparent p-4 text-[13px] leading-relaxed sm:p-5">
      <p className="flex items-center gap-2 text-sm font-extrabold">
        <FlaskConical className="size-5 text-primary" aria-hidden />
        وسم بيانات الاختبار
      </p>
      <p className="mt-1.5 text-muted-foreground">
        سجلات الاختبار (اسمها يقول اختبار، أو فيها بريدك المعروف، أو ردت منه) تلوّث الإحصائيات والطوابير.
        المعاينة تفحص بلا ما تكتب شي، والتطبيق يوسمها فقط — <b className="text-foreground">بلا حذف</b> — فتخرج من الإحصائيات والطوابير افتراضياً،
        وتقدر تشوفها متى احتجت من مفتاح «عرض بيانات الاختبار» في <Link href="/followups" className="font-bold text-primary hover:underline">المتابعة والمواعيد</Link>.
        سجل ألغيت وسمه يدوياً ما ينوسم آلياً مرة ثانية.
      </p>
      {error ? <p role="alert" className="mt-2 rounded-[18px] bg-destructive/[0.07] px-3.5 py-2.5 text-destructive">{error}</p> : null}

      {applied ? (
        <div role="status" className="mt-3 rounded-[18px] border border-emerald-500/40 bg-emerald-500/[0.06] px-4 py-3">
          <p className="flex items-center gap-2 font-extrabold">
            <CheckCircle2 className="size-5 text-emerald-600" aria-hidden />
            انوسم {applied.taggedCount} سجل كبيانات اختبار — خرجت من الإحصائيات والطوابير، وما انحذف شي.
          </p>
          {list(applied)}
        </div>
      ) : preview ? (
        <div className="mt-3">
          <p className="font-bold">
            {preview.taggedCount > 0
              ? `المعاينة لقت ${preview.taggedCount} سجل ينوسم كاختبار (فحصنا ${preview.ownerEmailsChecked} بريد معروف لك). ما انكتب شي بعد.`
              : "المعاينة ما لقت سجلات اختبار غير موسومة — بياناتك نظيفة من هذي الناحية."}
          </p>
          {list(preview)}
          {preview.taggedCount > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" disabled={pending} onClick={runApply} className="min-h-11">
                {pending ? "جاري الوسم…" : `تطبيق الوسم على ${preview.taggedCount} سجل`}
              </Button>
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setPreview(null)} className="min-h-11">إلغاء</Button>
            </div>
          ) : null}
        </div>
      ) : (
        <Button type="button" variant="outline" disabled={pending} onClick={runPreview} className="mt-3 min-h-11">
          <SearchCheck className="size-4" aria-hidden />
          {pending ? "جاري الفحص…" : "معاينة وسم بيانات الاختبار"}
        </Button>
      )}
    </div>
  );
}
