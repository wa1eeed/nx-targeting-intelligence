"use client";
import { useState, useTransition } from "react";
import { Play, Pause, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { toggleCampaignAction, deleteCampaignAction } from "@/lib/actions/campaigns";

export function CampaignToggle({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const active = status === "Active";
  const next = active ? "Paused" : "Active";
  return (
    <form action={(fd) => start(async () => { await toggleCampaignAction(fd); })}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={next} />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {active ? <Pause className="size-4" /> : <Play className="size-4" />}
        {active ? "إيقاف مؤقت" : "تفعيل"}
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
          <DialogDescription>تُحذف الحملة. الشركات والفرص تبقى لكن يُزال ارتباطها بها. لا يمكن التراجع.</DialogDescription>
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
