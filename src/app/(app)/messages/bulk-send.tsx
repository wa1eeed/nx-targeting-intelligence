"use client";
import { useState, useTransition } from "react";
import { Send, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bulkSendCampaignDraftsAction } from "@/lib/actions/emails";

const REASON: Record<string, string> = {
  campaign_paused: "الحملة متوقفة",
  ineligible: "غير مؤهل",
  suppressed: "في قائمة المنع",
  campaign_daily_limit_reached: "الحد اليومي للحملة",
  global_daily_limit_reached: "الحد اليومي العام",
  duplicate_message: "مكرّرة",
  no_from_address: "لا عنوان مُرسِل",
  provider_not_configured: "المزوّد غير مهيأ",
  not_approved: "غير معتمدة",
};

type Res = Awaited<ReturnType<typeof bulkSendCampaignDraftsAction>>;

/** One controlled batch per click: approve + send up to 20 of a campaign's pending
 *  drafts, reusing the full send path (eligibility, suppression, daily limit, dedupe). */
export function BulkSend({ campaignId, count }: { campaignId: string; count: number }) {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<Res | null>(null);
  if (!count) return null;

  const batch = Math.min(count, 20);

  function run() {
    if (!confirm(`سيتم اعتماد وإرسال حتى ${batch} رسالة من هذه الحملة فعلياً، مع احترام الحد اليومي والأهلية وقائمة المنع. متابعة؟`)) return;
    const fd = new FormData();
    fd.set("campaignId", campaignId);
    start(async () => setRes(await bulkSendCampaignDraftsAction(fd)));
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button size="sm" onClick={run} disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {pending ? "جارٍ الإرسال…" : `اعتماد وإرسال دفعة (${count})`}
      </Button>
      {res ? (
        res.error ? (
          <span className="text-[11px] text-destructive">
            {res.error === "campaign_paused" ? "الحملة متوقفة — فعّلها أولاً ليُسمح بالإرسال." : `تعذّر: ${res.error}`}
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="size-3.5" />أُرسلت {res.sent}
            </span>
            {res.remaining ? <span>· متبقّية {res.remaining} (اضغط مجدداً)</span> : null}
            {res.skipped ? (
              <span>· تُخطّيت {res.skipped}{Object.keys(res.reasons).length ? `: ${Object.entries(res.reasons).map(([k, v]) => `${REASON[k] ?? k} ${v}`).join("، ")}` : ""}</span>
            ) : null}
          </span>
        )
      ) : null}
    </div>
  );
}
