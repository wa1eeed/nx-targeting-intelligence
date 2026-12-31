import { Sparkles } from "lucide-react";
import { CollapsibleCard } from "@/components/ui/collapsible-card";
import { parseLeadAnalysis } from "@/lib/lead-analysis";
import { formatDate } from "@/lib/utils";

/**
 * تحليل موجه لنا (owner 2026-12-31 06:20): وضع العميل المحتمل / الفرصة
 * اللي نقدمها له / الأدلة المؤكدة بمصدرها وتاريخها / وش الخطوة الجاية.
 * Structured stored text renders as those sections; legacy outreach-style
 * text is shown as-is under an honest label, with the confirmed evidence
 * (data sources) and next step from real records — nothing invented.
 */
export function LeadAnalysisCard({
  analysis,
  sources,
  nextStepLines,
}: {
  analysis: string;
  sources: { label?: string; url?: string; verifiedAt?: string }[];
  nextStepLines: string[];
}) {
  const view = parseLeadAnalysis(analysis);
  return (
    <CollapsibleCard title="تحليل الذكاء الاصطناعي — موجه لنا" icon={<Sparkles className="size-4 text-primary" />}>
      <div className="space-y-4">
        {view.sections.map((s) => (
          <section key={s.title}>
            <h3 className="text-sm font-extrabold">{s.title}</h3>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{s.body}</p>
          </section>
        ))}
        {view.legacyText ? (
          <>
            <section>
              <h3 className="text-sm font-extrabold">وش نعرفه عن العميل المحتمل</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                النص المحفوظ أدناه كُتب بصيغة تخاطب العميل، فهو ملاحظة خام مو تحليل موجه لنا.
                التحليلات الجديدة تنكتب بأقسام: وضع العميل المحتمل، الفرصة اللي نقدمها له،
                الأدلة المؤكدة، وش الخطوة الجاية.
              </p>
              <blockquote className="mt-2 whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 text-sm leading-relaxed text-muted-foreground">
                {view.legacyText}
              </blockquote>
              <p className="mt-1 text-[11px] text-muted-foreground">المصدر: نص التحليل المحفوظ عند اكتشاف العميل المحتمل، كما هو بدون تعديل.</p>
            </section>
            {sources.length ? (
              <section>
                <h3 className="text-sm font-extrabold">الأدلة المؤكدة</h3>
                <ul className="mt-1 space-y-1">
                  {sources.map((s, i) => (
                    <li key={i} className="text-sm text-muted-foreground">
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noreferrer" dir="ltr" className="text-primary hover:underline break-all">{s.label || s.url}</a>
                      ) : (s.label || "مصدر مسجل")}
                      {s.verifiedAt ? <span className="tabular-nums"> · تحققنا {formatDate(s.verifiedAt)}</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {nextStepLines.length ? (
              <section>
                <h3 className="text-sm font-extrabold">وش الخطوة الجاية</h3>
                {nextStepLines.map((l, i) => (
                  <p key={i} className="mt-1 text-sm leading-relaxed text-muted-foreground">{l}</p>
                ))}
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </CollapsibleCard>
  );
}
