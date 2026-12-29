"use client";
import { useState, useTransition } from "react";
import { Send, Loader2, CheckCircle2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { bulkSendCampaignDraftsAction, previewBulkSendAction } from "@/lib/actions/emails";
import { holdReasonAr } from "@/lib/services/campaign-gates";

type Res = Awaited<ReturnType<typeof bulkSendCampaignDraftsAction>>;
type Preview = Awaited<ReturnType<typeof previewBulkSendAction>>;

/** Bulk approve+send with a real preview first: exactly which ≤20 messages
 *  are included (by company) and who is excluded why — no blind confirm().
 *  The send itself still passes eligibility/suppression/daily-limit gates. */
export function BulkSend({ campaignId, count }: { campaignId: string; count: number }) {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<Res | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [open, setOpen] = useState(false);
  if (!count) return null;

  function openPreview() {
    start(async () => {
      const p = await previewBulkSendAction(campaignId);
      setPreview(p);
      setOpen(true);
    });
  }
  function run() {
    const fd = new FormData();
    fd.set("campaignId", campaignId);
    start(async () => {
      setRes(await bulkSendCampaignDraftsAction(fd));
      setOpen(false);
    });
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button size="sm" onClick={openPreview} disabled={pending} className="min-h-11">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}
        معاينة دفعة الإرسال ({count} معتمدة جاهزة)
      </Button>
      {res ? (
        res.error ? (
          <span role="alert" className="text-xs text-destructive">
            {res.error === "campaign_paused" ? "الحملة متوقفة — فعّلها أولاً ليُسمح بالإرسال." : `تعذّر: ${holdReasonAr(res.error)}`}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
              <CheckCircle2 className="size-3.5" />أُرسلت {res.sent}
            </span>
            {res.remaining ? <span>· متبقّية {res.remaining} (عايِن دفعة أخرى)</span> : null}
            {res.skipped ? (
              <span>· تخطينا {res.skipped}{Object.keys(res.reasons).length ? `: ${Object.entries(res.reasons).map(([k, v]) => `${holdReasonAr(k)} ${v}`).join("، ")}` : ""}</span>
            ) : null}
          </span>
        )
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>معاينة الدفعة قبل الإرسال</DialogTitle>
            <DialogDescription>
              {preview?.ok
                ? `حملة «${preview.campaignName}»: ${preview.approvedOnly ? "المعتمدة فقط تدخل الدفعة" : "ستُعتمد المسودات المولّدة وتُرسل"} — ${preview.included.length} رسالة من ${preview.totalPending} معلّقة (حجم الدفعة ${preview.batchSize})، وتطلع بالتباعد (${preview.spacingMinutes} دقائق) والحدود اليومية/الساعية ونافذة الإرسال، مو كلها بنفس اللحظة.`
                : preview && !preview.ok && preview.error === "campaign_paused"
                  ? "الحملة متوقفة — فعّلها أولاً ليُسمح بالإرسال."
                  : "تعذّرت المعاينة."}
            </DialogDescription>
          </DialogHeader>
          {preview?.ok ? (
            <div className="space-y-3">
              {preview.included.length ? (
                <ul className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-border/70 p-2">
                  {preview.included.map((m) => (
                    <li key={m.id} className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-2 text-sm hover:bg-muted/50">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{m.company}</span>
                        <span className="block truncate text-xs text-muted-foreground">{m.subject}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">
                        {m.status === "Approved" ? "معتمدة" : "ستُعتمد"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  لا رسالة مؤهلة في هذه الدفعة.
                  {preview.excludedLabels.some((x) => x.reason === "not_approved")
                    ? " المسودات غير المعتمدة لا تدخل الدفعة (إعداد «الدفعة للرسائل المعتمدة بس») — اعتمِدها أولاً من تاب «يحتاج اعتمادك» بزر «اعتماد كل الجاهزة»، ثم عايِن الدفعة من تاب «معتمدة، بتطلع لحالها»."
                    : ""}
                </p>
              )}
              {preview.excluded ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  مستبعدة {preview.excluded}: {preview.excludedLabels.map((x) => `${x.label} (${x.count})`).join("، ")}
                </p>
              ) : null}
              <div className="flex gap-2 pt-1">
                <Button onClick={run} disabled={pending || !preview.included.length} className="min-h-11">
                  <Send className="size-4" />إرسال الدفعة ({preview.included.length})
                </Button>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="min-h-11">إلغاء</Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
