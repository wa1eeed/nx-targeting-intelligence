"use client";
import { useState, useTransition } from "react";
import { Pause, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { toggleCampaignAction, deleteCampaignAction } from "@/lib/actions/campaigns";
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

export function DeleteCampaign({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" aria-label="حذف"><Trash2 className="size-4" /></Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>حذف الحملة</DialogTitle>
          <DialogDescription>تنحذف الحملة، والشركات والفرص تبقى بس ينفك ارتباطها بها. ما تقدر ترجع بعد الحذف.</DialogDescription>
        </DialogHeader>
        <form action={deleteCampaignAction} className="flex gap-2 justify-start">
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="destructive">نعم، احذف</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
