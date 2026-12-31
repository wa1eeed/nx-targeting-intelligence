import { AlertTriangle, ArrowLeft } from "lucide-react";
import { formatFullTimestamp } from "@/lib/utils";

/** The one situation card on company/opportunity pages (owner 2026-12-31):
 *  plain Saudi lines — الوضع الحين / وش تسوي / متى — never label chips
 *  («الموعد: … الشرط: …») and never internal jargon. It is information,
 *  not a button: actions live inside it as real filled buttons. */

export type NextStepView = {
  title: string;
  detail: string;
  action: string;
  timing: string;
  tone: "warning" | "danger" | "primary" | "success";
  dueAt?: string | null;
  lastSentAt?: string | null;
};

const TONE: Record<NextStepView["tone"], string> = {
  danger: "border-destructive/35 bg-destructive/[0.06]",
  warning: "border-amber-500/35 bg-amber-500/[0.07]",
  success: "border-emerald-500/35 bg-emerald-500/[0.06]",
  primary: "border-primary/25 bg-primary/[0.04]",
};

export function NextStepCard({ step, alert = false, children }: {
  step: NextStepView;
  alert?: boolean;
  /** Real action buttons for this situation, if any. */
  children?: React.ReactNode;
}) {
  const timingBits = [
    step.timing,
    step.dueAt ? formatFullTimestamp(step.dueAt) : null,
    step.lastSentAt ? `آخر رسالة طلعت: ${formatFullTimestamp(step.lastSentAt)}` : null,
  ].filter(Boolean);
  return (
    <section
      role={alert ? "alert" : undefined}
      aria-label="وضع العميل المحتمل والخطوة الجاية"
      className={`mb-5 flex flex-wrap items-start gap-3 rounded-2xl border px-5 py-4 ${TONE[step.tone]}`}
    >
      {alert
        ? <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        : <ArrowLeft className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-extrabold leading-relaxed">
          <span className="text-muted-foreground">الوضع الحين: </span>{step.title}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">{step.detail}</p>
        <p className="text-sm leading-relaxed">
          <span className="font-bold">وش تسوي: </span>{step.action}
        </p>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          <span className="font-bold text-foreground">متى: </span>
          <span className="tabular-nums">{timingBits.join(" · ")}</span>
        </p>
      </div>
      {children ? <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div> : null}
    </section>
  );
}
