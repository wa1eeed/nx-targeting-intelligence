"use client";
import { useState, useTransition } from "react";
import { CheckCheck, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { bulkApproveReadyDraftsAction } from "@/lib/actions/emails";
import { holdReasonAr } from "@/lib/services/campaign-gates";

type Res = Awaited<ReturnType<typeof bulkApproveReadyDraftsAction>>;

/** Bulk approve READY drafts in the current campaign filter. The count is
 *  computed server-side with the same lane rules (generated + non-held), and
 *  the confirm states the exclusions plainly before anything is approved.
 *  Approval only — dispatch still follows window/caps/spacing/cooldown. */
export function BulkApprove({ campaignId, count, scopeLabel }: { campaignId: string; count: number; scopeLabel: string }) {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<Res | null>(null);
  const [open, setOpen] = useState(false);
  if (!count && !res) return null;

  function run() {
    const fd = new FormData();
    fd.set("campaignId", campaignId);
    start(async () => {
      setRes(await bulkApproveReadyDraftsAction(fd));
      setOpen(false);
    });
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      {count ? (
        <Button size="sm" variant="outline" onClick={() => setOpen(true)} disabled={pending} className="min-h-11">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <CheckCheck className="size-4" />}
          اعتماد كل الجاهزة ({count})
        </Button>
      ) : null}
      {res ? (
        res.error ? (
          <span role="alert" className="text-xs text-destructive">ما قدرنا نعتمدها كلها: {holdReasonAr(res.error)}</span>
        ) : (
          <span className="text-xs text-muted-foreground inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
              <CheckCircle2 className="size-3.5" />اعتمدنا {res.approved}
            </span>
            {res.skipped ? (
              <span>· تخطينا {res.skipped}{Object.keys(res.reasons).length ? `: ${Object.entries(res.reasons).map(([k, v]) => `${holdReasonAr(k)} ${v}`).join("، ")}` : ""}</span>
            ) : null}
            {res.remaining ? <span>· باقي {res.remaining} فوق حد الدفعة — كرّر الاعتماد</span> : null}
          </span>
        )
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>اعتماد كل المسودات الجاهزة؟</DialogTitle>
            <DialogDescription>
              بنعتمد {count} رسالة جاهزة من {scopeLabel}، بس اللي نصها مكتمل ومو واقفة. 
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm leading-relaxed">
            <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2.5 text-[13px] text-amber-700 dark:text-amber-300">
              <span className="font-semibold">وش بيصير: </span>
              هذا الزر يعتمد بس، ما يرسل الحين. بعد الاعتماد بتطلع الرسائل لحالها في أيام ووقت الإرسال، وضمن حد اليوم، وبين كل رسالة والثانية وقت.
            </p>
            <p className="text-muted-foreground">
              ما بتدخل: اللي تنتظر موعدها، والواقفة، واللي ناقصها نص، ورسائل الحملات الموقوفة أو «بحث بس، بدون رسائل». هذي تبقى مثل ما هي لين تقرر فيها لحالها.
            </p>
            <div className="flex gap-2 pt-1">
              <Button onClick={run} disabled={pending} className="min-h-11">
                <CheckCheck className="size-4" />اعتمِد {count} جاهزة
              </Button>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="min-h-11">إلغاء</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
