import { CheckCircle2, Circle } from "lucide-react";
import { opportunityCriteria } from "@/lib/qualification";
import { cn } from "@/lib/utils";

/** Visual "X من 3" opportunity-qualification checklist for a company. */
export function QualificationBar({
  fitScore,
  qualification,
  hasOpportunity,
  compact = false,
}: {
  fitScore?: number | null;
  qualification?: unknown;
  hasOpportunity?: boolean;
  compact?: boolean;
}) {
  const { items, met, total } = opportunityCriteria({ fitScore, qualification, hasOpportunity });
  const complete = met === total;

  if (compact) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
          complete ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground",
        )}
        title={`معايير التأهيل المتحقّقة: ${met} من ${total}`}
      >
        <CheckCircle2 className="size-3" />
        {met}/{total}
      </span>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {complete ? "مؤهّلة لفتح فرصة بيع" : `تحقّق ${met} من ${total} معايير`}
        </span>
        <span className="text-xs font-bold tabular-nums">{met} / {total}</span>
      </div>
      <div className="flex gap-1.5">
        {items.map((i) => (
          <div
            key={i.key}
            className={cn("h-1.5 flex-1 rounded-full transition-colors", i.met ? "grad-bg" : "bg-muted")}
          />
        ))}
      </div>
      <ul className="space-y-1.5">
        {items.map((i) => (
          <li key={i.key} className="flex items-start gap-2 text-xs">
            {i.met ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-500 mt-px" />
            ) : (
              <Circle className="size-4 shrink-0 text-muted-foreground mt-px" />
            )}
            <span className="min-w-0">
              <span className={i.met ? "" : "text-muted-foreground"}>{i.label}</span>
              <span className="text-muted-foreground"> — {i.hint}</span>
            </span>
          </li>
        ))}
      </ul>
      {!complete ? (
        <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-2">
          تُفتح لهالعميل المحتمل فرصة بيع مسجّلة — العميل المحتمل يبقى كياناً واحداً، والفرصة محاولة البيع داخل حملة أو لمنتج محدد عند تحقّق المعايير الثلاثة. المعايير غير المحقّقة أعلاه هي ما تبقّى.
        </p>
      ) : null}
    </div>
  );
}
