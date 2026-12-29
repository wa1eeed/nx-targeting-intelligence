"use client";
import { useState, useTransition } from "react";
import { CheckCircle2, Send, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { approveEmailAction, sendEmailAction } from "@/lib/actions/emails";
import { holdReasonAr } from "@/lib/services/campaign-gates";

const reasonLabels: Record<string, string> = {
  not_approved: "الرسالة غير معتمدة.",
  ineligible: "المستلم غير مؤهل للتواصل.",
  provider_not_configured: "مزود البريد (Resend) ما انضبط للحين.",
  no_from_address: "لا يوجد عنوان مُرسِل.",
  suppressed: "العنوان في الممنوعين من المراسلة.",
  campaign_paused: "إرسال الحملة متوقف.",
  campaign_research_only: "الحملة في وضع بحث بس، بدون رسائل.",
  campaign_daily_limit_reached: "تم بلوغ الحد اليومي للحملة.",
  global_daily_limit_reached: "تم بلوغ الحد اليومي العام.",
  duplicate_message: "رسالة مطابقة أُرسلت لهذا المستلم من قبل — مُنع التكرار.",
};

/** Queue row primary action. The UI never offers what the engine will
 *  refuse: approve only generated+unheld drafts, send only
 *  approved+generated+unheld, retry only failed. Blocked states show the
 *  Arabic reason instead of a doomed button. */
export function MessageActions({
  id, status, contentGenerated = true, held = false, scheduledLater = false, holdReason,
}: {
  id: string; status: string; contentGenerated?: boolean; held?: boolean; scheduledLater?: boolean; holdReason?: string | null;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  // Scheduled-later (owner 2026-12-26): not due yet, no decision now.
  // Preview only on the card; no approve/edit/reject buttons implying action.
  if (scheduledLater && ["Draft", "Approved"].includes(status)) {
    return <span className="text-xs font-medium text-muted-foreground">لا إجراء منك الآن — ترسل آلياً في موعدها إن لم يرد العميل</span>;
  }
  if (held && ["Draft", "Approved"].includes(status)) {
    return <span className="text-xs font-medium text-destructive">{holdReasonAr(holdReason)}</span>;
  }
  if (status === "Draft" && !contentGenerated) {
    return <span className="text-xs font-medium text-amber-800 dark:text-amber-300">بانتظار توليد المحتوى — لا اعتماد قبل التوليد</span>;
  }

  if (status === "Draft") {
    return (
      <form action={(fd) => start(async () => { await approveEmailAction(fd); })}>
        <input type="hidden" name="id" value={id} />
        <Button size="sm" variant="outline" type="submit" disabled={pending} className="min-h-11">
          <CheckCircle2 className="size-4" />اعتماد
        </Button>
      </form>
    );
  }

  if (status === "Approved" || status === "Failed") {
    const retry = status === "Failed";
    return (
      <div className="flex flex-col items-end gap-1">
        <form
          action={(fd) =>
            start(async () => {
              const res = await sendEmailAction(fd);
              if (res && !res.ok) {
                const r = (res as any).reasons?.[0] ?? (res as any).error;
                setMsg(reasonLabels[r] ?? holdReasonAr(r));
              } else {
                setMsg(null);
              }
            })
          }
        >
          <input type="hidden" name="id" value={id} />
          <Button size="sm" type="submit" disabled={pending} className="min-h-11" variant={retry ? "outline" : "default"}>
            {retry ? <RotateCcw className="size-4" /> : <Send className="size-4" />}
            {pending ? "جارٍ الإرسال..." : retry ? "إعادة محاولة" : "إرسال"}
          </Button>
        </form>
        {msg ? <span role="alert" className="text-xs text-destructive">{msg}</span> : null}
      </div>
    );
  }

  return null;
}
