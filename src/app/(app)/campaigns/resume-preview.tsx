"use client";
import { useState, useTransition } from "react";
import { Play, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { previewResumeAction } from "@/lib/actions/queue";
import { toggleCampaignAction, setSendingPausedAction } from "@/lib/actions/campaigns";

type Preview = Awaited<ReturnType<typeof previewResumeAction>>;

const fmt = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        timeZone: "Asia/Riyadh", weekday: "short", day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit", hour12: false,
      }).format(new Date(iso))
    : "—";

/**
 * Resume preview (Wave 3): before confirming a resume, show exactly what
 * will happen — how many scheduled steps reschedule from now (spread by
 * window/days/caps/spacing, first→last), how many overdue go to human
 * review instead, and what happens to approved/draft/template messages.
 * Confirm then runs the same unified resume path (status toggle or sending
 * switch), which applies the previewed plan.
 */
export function ResumePreviewButton({
  campaignId,
  mode,
  label = "استئناف…",
}: {
  campaignId: string;
  /** status = Paused/Archived/Draft -> Active; sending = sendingPaused off. */
  mode: "status" | "sending";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Preview>(null);
  const [pending, start] = useTransition();

  function openPreview() {
    start(async () => {
      setPreview(await previewResumeAction(campaignId));
      setOpen(true);
    });
  }
  function confirm() {
    const fd = new FormData();
    fd.set("id", campaignId);
    start(async () => {
      if (mode === "status") {
        fd.set("status", "Active");
        await toggleCampaignAction(fd);
      } else {
        await setSendingPausedAction(fd); // no sendingPaused field = off
      }
      setOpen(false);
    });
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={pending} onClick={openPreview}>
        {pending && !open ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>معاينة الاستئناف{preview ? ` — ${preview.campaignName}` : ""}</DialogTitle>
            <DialogDescription>
              هذا اللي بيصير إذا أكدت: إعادة جدولة من لحظة الاستئناف، بالترتيب، داخل النافذة والأيام والحدود والتباعد — ما فيه دفعة وحدة.
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <div className="space-y-3 text-sm leading-relaxed">
              <ul className="space-y-1.5 rounded-xl bg-muted/40 px-4 py-3">
                <li><b>{preview.rescheduled}</b> خطوة مجدولة تُعاد جدولتها
                  {preview.firstAt ? <> من <b>{fmt(preview.firstAt)}</b> إلى <b>{fmt(preview.lastAt)}</b></> : null}
                  {" "}(حد يومي {preview.dailyLimit}، تباعد {preview.spacingMinutes} دقائق).</li>
                <li><b>{preview.review}</b> متأخرة أكثر من {preview.overdueReviewDays} أيام تنحجز لمراجعتك وما تطلع لحالها
                  {preview.reviewCompanies.length ? <>: {preview.reviewCompanies.join("، ")}</> : null}.</li>
                <li><b>{preview.approved}</b> معتمدة تدخل كل اللي بيطلع وتطلع بالتباعد والحدود (أو بإرسالك اليدوي إذا الإرسال الآلي موقف).</li>
                <li><b>{preview.drafts}</b> مسودة تنتظر اعتمادك، و<b>{preview.templates}</b> قالب ما انكتب للحين، يبقى واقف ما يعتمد ولا يرسل.</li>
                {preview.heldActions ? <li><b>{preview.heldActions}</b> خطوة واقفة من قبل، تبقى تنتظر قرارك في الطابور.</li> : null}
              </ul>
              {preview.assignments.length ? (
                <div>
                  <div className="mb-1.5 font-semibold">أول المواعيد بعد الاستئناف</div>
                  <ol className="max-h-44 divide-y divide-border/60 overflow-y-auto rounded-xl border border-border/70">
                    {preview.assignments.map((a, i) => (
                      <li key={i} className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-2">
                        <span className="min-w-0 truncate">{i + 1}. {a.company}</span>
                        <span className="shrink-0 tabular-nums font-semibold">{fmt(a.newDueAt)}</span>
                      </li>
                    ))}
                  </ol>
                  {preview.rescheduled > preview.assignments.length ? (
                    <p className="mt-1 text-xs text-muted-foreground">و{preview.rescheduled - preview.assignments.length} بعدها بنفس الترتيب والتباعد.</p>
                  ) : null}
                </div>
              ) : null}
              <div className="flex gap-2 pt-1">
                <Button type="button" className="min-h-11" disabled={pending} onClick={confirm}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
                  تأكيد الاستئناف
                </Button>
                <Button type="button" variant="ghost" className="min-h-11" onClick={() => setOpen(false)}>إلغاء</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">ما قدرنا نعرض المعاينة. حدث الصفحة وحاول مرة ثانية.</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
