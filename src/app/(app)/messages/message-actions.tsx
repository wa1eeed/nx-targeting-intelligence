"use client";
import { useState, useTransition } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { approveEmailAction, sendEmailAction } from "@/lib/actions/emails";

const reasonLabels: Record<string, string> = {
  not_approved: "الرسالة غير معتمدة.",
  ineligible: "المستلم غير مؤهل للتواصل.",
  provider_not_configured: "مزود البريد (Resend) غير مهيأ.",
  no_from_address: "لا يوجد عنوان مُرسِل.",
  suppressed: "العنوان في قائمة المنع.",
  campaign_paused: "إرسال الحملة متوقف.",
  campaign_research_only: "الحملة في وضع بحث فقط.",
  campaign_daily_limit_reached: "تم بلوغ الحد اليومي للحملة.",
  global_daily_limit_reached: "تم بلوغ الحد اليومي العام.",
  duplicate_message: "رسالة مطابقة أُرسلت لهذا المستلم من قبل — مُنع التكرار.",
};

export function MessageActions({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  if (status === "Draft") {
    return (
      <form
        action={(fd) => start(async () => { await approveEmailAction(fd); })}
      >
        <input type="hidden" name="id" value={id} />
        <Button size="sm" variant="outline" type="submit" disabled={pending}>
          <CheckCircle2 className="size-4" />اعتماد
        </Button>
      </form>
    );
  }

  if (status === "Approved") {
    return (
      <div className="flex flex-col items-end gap-1">
        <form
          action={(fd) =>
            start(async () => {
              const res = await sendEmailAction(fd);
              if (res && !res.ok) {
                const r = (res as any).reasons?.[0] ?? (res as any).error;
                setMsg(reasonLabels[r] ?? `تعذّر الإرسال: ${r}`);
              } else {
                setMsg(null);
              }
            })
          }
        >
          <input type="hidden" name="id" value={id} />
          <Button size="sm" type="submit" disabled={pending}>
            <Send className="size-4" />{pending ? "جارٍ الإرسال..." : "إرسال"}
          </Button>
        </form>
        {msg ? <span className="text-[11px] text-destructive">{msg}</span> : null}
      </div>
    );
  }

  return null;
}
