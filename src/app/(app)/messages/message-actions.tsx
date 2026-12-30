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
  global_daily_limit_reached: "اكتمل مجموع رسائل الاستهداف اليوم من كل الحملات.",
  duplicate_message: "رسالة مطابقة أُرسلت لهذا المستلم من قبل — مُنع التكرار.",
};

/** Queue card primary action (owner 2026-12-29): «اعتماد» is the one
 *  prominent action. An approved message sends itself in the sending
 *  window, so «إرسال الآن» is NOT a competing primary button — it lives
 *  in the card's «المزيد» menu (placement="menu") with its difference
 *  spelled out. Blocked states render nothing here: the card shows one
 *  state sentence, never a second competing explanation. The UI never
 *  offers what the engine will refuse: approve only generated+unheld
 *  drafts, send only approved+generated+unheld, retry only failed. */
export function MessageActions({
  id, status, contentGenerated = true, held = false, scheduledLater = false, placement = "primary",
}: {
  id: string; status: string; contentGenerated?: boolean; held?: boolean; scheduledLater?: boolean;
  /** "primary" = prominent card action; "menu" = quiet «المزيد» menu item. */
  placement?: "primary" | "menu";
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  // Scheduled-later / held / ungenerated: no decision button now; the
  // card's single state sentence explains why (owner 2026-12-26/29).
  if (scheduledLater && ["Draft", "Approved"].includes(status)) return null;
  if (held && ["Draft", "Approved"].includes(status)) return null;
  if (status === "Draft" && !contentGenerated) return null;

  if (status === "Draft") {
    return (
      <form action={(fd) => start(async () => { await approveEmailAction(fd); })}>
        <input type="hidden" name="id" value={id} />
        <Button type="submit" disabled={pending} className="min-h-11 px-6 text-sm">
          <CheckCircle2 className="size-4" />{pending ? "جارٍ الاعتماد..." : "اعتماد"}
        </Button>
      </form>
    );
  }

  if (status === "Approved" || status === "Failed") {
    const retry = status === "Failed";
    return (
      <div className={placement === "menu" ? "w-full" : "flex flex-col items-end gap-1"}>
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
          {retry ? (
            <Button type="submit" disabled={pending} variant="outline" className="min-h-11 px-5 text-sm">
              <RotateCcw className="size-4" />
              {pending ? "جارٍ الإرسال..." : "إعادة محاولة"}
            </Button>
          ) : placement === "primary" ? (
            // Default placement (e.g. company page): unchanged send button.
            // The messages queue passes placement="menu" instead, so there
            // «إرسال الآن» never competes with «اعتماد».
            <Button type="submit" disabled={pending} className="min-h-11 px-5 text-sm">
              <Send className="size-4" />
              {pending ? "جارٍ الإرسال..." : "إرسال"}
            </Button>
          ) : (
            <button
              type="submit"
              disabled={pending}
              className="flex min-h-11 w-full flex-col items-start justify-center gap-0.5 rounded-lg px-3 py-2 text-start transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2 text-sm font-bold">
                <Send className="size-4 text-primary" />
                {pending ? "جارٍ الإرسال..." : "إرسال الآن"}
              </span>
              <span className="ps-6 text-xs font-medium text-muted-foreground">يطلع الحين، بدون انتظار وقت الإرسال</span>
            </button>
          )}
        </form>
        {msg ? <span role="alert" className="block px-3 py-1 text-xs text-destructive">{msg}</span> : null}
      </div>
    );
  }

  return null;
}
