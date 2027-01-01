"use client";
import { useState, useTransition } from "react";
import { Pause, Trash2, Archive, ArchiveRestore } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { toggleCampaignAction, deleteCampaignAction, archiveCampaignAction } from "@/lib/actions/campaigns";
import type { CampaignDeleteImpact } from "@/lib/services/campaign-lifecycle";
import { ResumePreviewButton } from "./resume-preview";

export function CampaignToggle({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const active = status === "Active";
  // Resuming always goes through the preview screen first (Wave 3).
  if (!active) return <ResumePreviewButton campaignId={id} mode="status" label="تفعيل…" />;
  return (
    <form action={(fd) => start(async () => { await toggleCampaignAction(fd); })}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value="Paused" />
      <Button type="submit" variant="outline" size="sm" className="min-h-11" disabled={pending}>
        <Pause className="size-4" />
        إيقاف مؤقت
      </Button>
    </form>
  );
}

export function ArchiveCampaign({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const archived = status === "Archived";
  return (
    <form action={(fd) => start(async () => { await archiveCampaignAction(fd); })}>
      <input type="hidden" name="id" value={id} />
      {archived ? <input type="hidden" name="unarchive" value="1" /> : null}
      <Button type="submit" variant="outline" size="sm" className="min-h-11" disabled={pending}>
        {archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
        {archived ? "إرجاع من الأرشيف" : "أرشفة الحملة"}
      </Button>
    </form>
  );
}

/** Delete wizard: exact impact counts first, safe defaults pre-chosen,
 *  hard delete is explicit opt-in and blocked when replies/meetings exist. */
export function DeleteCampaign({ id, impact }: { id: string; impact?: CampaignDeleteImpact | null }) {
  const [open, setOpen] = useState(false);
  const rows: [string, number][] = impact ? [
    ["عملاء محتملون مرتبطون", impact.companies],
    ["منها انراسلت قبل", impact.companiesContacted],
    ["منها ما انراسلت أبداً", impact.companiesNeverContacted],
    ["فرص", impact.opportunities],
    ["رسائل معلقة بتنلغي", impact.pendingMessages],
    ["أعمال معلقة بتنلغي", impact.pendingActions + impact.pendingTasks],
    ["رسائل طلعت (تبقى في السجل)", impact.sentHistory],
    ["ردود (تبقى في السجل)", impact.replies],
  ] : [];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-destructive" aria-label="حذف الحملة"><Trash2 className="size-4" /></Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>حذف الحملة{impact ? ` «${impact.campaignName}»` : ""}</DialogTitle>
          <DialogDescription>
            الأرشفة هي الخيار الآمن عادة: توقف كل الشغل وتحفظ التاريخ وتقدر ترجعها. إذا مصر على الحذف، هذا وش بيصير بالضبط:
          </DialogDescription>
        </DialogHeader>
        {impact ? (
          <dl className="space-y-1.5 rounded-[22px] border border-border bg-muted/40 p-3 text-sm">
            {rows.map(([label, n]) => (
              <div key={label} className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-extrabold tabular-nums">{n}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <ul className="list-disc space-y-1 ps-5 text-[13px] leading-relaxed text-muted-foreground">
          <li>المعلق ينلغي، ما يتحول لرسائل بلا حملة قابلة للإرسال.</li>
          <li>الفرص تتسكر وتتأرشف بسبب «انحذفت الحملة»، ما تنحذف.</li>
          <li>العملاء المحتملون يبقون في قائمتك موسومين باسم الحملة وتاريخ آخر مراسلة.</li>
          <li>سجل اللي طلع والردود يبقى، وقائمة المنع ما تنلمس.</li>
        </ul>
        <form action={deleteCampaignAction} className="space-y-3">
          <input type="hidden" name="id" value={id} />
          {impact && !impact.isEmpty ? (
            <fieldset className="space-y-2 rounded-[22px] border border-destructive/30 p-3 text-sm" disabled={impact.hardDeleteBlocked}>
              <legend className="px-1 font-bold text-destructive">حذف نهائي إضافي (اختياري)</legend>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="hardDeleteOpportunities" className="size-4" />
                احذف الفرص نهائياً ({impact.opportunities})
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="hardDeleteCompanies" className="size-4" />
                احذف العملاء المحتملين اللي ما لهم سجل مراسلة نهائياً (من أصل {impact.companies})
              </label>
              {impact.hardDeleteBlockReason ? <p className="text-[13px] text-destructive">{impact.hardDeleteBlockReason}</p> : null}
            </fieldset>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" variant="destructive" className="min-h-11">نعم، احذف الحملة</Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
