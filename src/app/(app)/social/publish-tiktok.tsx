"use client";
import { useState } from "react";
import { Send, Inbox, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select, Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { publishToTiktokAction } from "@/lib/actions/social";

const PRIVACY_LABEL: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "للجميع (عام)",
  MUTUAL_FOLLOW_FRIENDS: "الأصدقاء",
  FOLLOWER_OF_CREATOR: "المتابعون",
  SELF_ONLY: "خاص (أنا فقط)",
};

function Toggle({ name, label, defaultChecked, disabled }: { name: string; label: string; defaultChecked?: boolean; disabled?: boolean }) {
  return (
    <label className={`flex min-h-11 items-center gap-2 text-sm ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} disabled={disabled} className="size-4 accent-[hsl(var(--primary))]" />
      {label}
    </label>
  );
}

/** Publish-to-TikTok dialog: choose inbox draft vs direct post + privacy/interaction. */
export function PublishToTiktok({
  postId,
  canDirect,
  privacyOptions = ["SELF_ONLY"],
  commentDisabled,
  duetDisabled,
  stitchDisabled,
}: {
  postId: string;
  canDirect?: boolean;
  privacyOptions?: string[];
  commentDisabled?: boolean;
  duetDisabled?: boolean;
  stitchDisabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"inbox" | "direct">("inbox");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="min-h-11"><Send className="size-3.5" />تيك توك</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>النشر على تيك توك</DialogTitle>
          <DialogDescription>اختر طريقة النشر وخياراته. تسحب تيك توك الوسائط من روابطها.</DialogDescription>
        </DialogHeader>
        <form action={async (fd) => { await publishToTiktokAction(fd); setOpen(false); }} className="space-y-3">
          <input type="hidden" name="id" value={postId} />

          <Field label="طريقة النشر">
            <Select name="mode" value={mode} onChange={(e) => setMode(e.target.value as any)}>
              <option value="inbox">مسودة في تيك توك (تنشرها من التطبيق)</option>
              <option value="direct" disabled={!canDirect}>نشر مباشر على الحساب{canDirect ? "" : " — يتطلب صلاحية video.publish واجتياز المراجعة"}</option>
            </Select>
          </Field>

          <div className={`rounded-lg border px-3 py-2 text-xs ${mode === "inbox" ? "border-primary/25 bg-primary/[0.04]" : "border-amber-500/30 bg-amber-500/[0.05]"}`}>
            {mode === "inbox" ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Inbox className="size-3.5 text-primary" />يُرسَل كمسودة لصندوق تيك توك — تراجعه وتنشره بنقرة من التطبيق. لا يتطلب مراجعة.</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300"><Globe2 className="size-3.5" />نشر مباشر. قبل اجتياز مراجعة تيك توك يُقيَّد المحتوى «خاص».</span>
            )}
          </div>

          {mode === "direct" ? (
            <>
              <Field label="مستوى الخصوصية (الافتراضي: خاص — غيّره بوعي)">
                <Select name="privacyLevel" defaultValue={privacyOptions.includes("SELF_ONLY") ? "SELF_ONLY" : privacyOptions[0] ?? "SELF_ONLY"}>
                  {privacyOptions.map((p) => <option key={p} value={p}>{PRIVACY_LABEL[p] ?? p}</option>)}
                </Select>
              </Field>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
                <Toggle name="disableComment" label="إيقاف التعليق" disabled={commentDisabled} defaultChecked={commentDisabled} />
                <Toggle name="disableDuet" label="إيقاف Duet" disabled={duetDisabled} defaultChecked={duetDisabled} />
                <Toggle name="disableStitch" label="إيقاف Stitch" disabled={stitchDisabled} defaultChecked={stitchDisabled} />
              </div>
              <div className="rounded-lg border border-border/70 p-2.5 space-y-1.5">
                <div className="text-xs font-medium text-muted-foreground">الإفصاح التجاري (إن لزم)</div>
                <Toggle name="yourBrand" label="يروّج لعلامتي التجارية" />
                <Toggle name="brandedContent" label="شراكة مدفوعة" />
              </div>
            </>
          ) : null}

          <Field label="موعد النشر (اختياري — اتركه فارغاً للنشر الآن)">
            <Input type="datetime-local" name="scheduledAt" dir="ltr" />
          </Field>

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" style={{ background: "#010101" }} className="text-white hover:brightness-125"><Send className="size-4" />إرسال إلى تيك توك</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
          <p className="text-xs text-muted-foreground">إن حدّدت موعداً، ينشر المجدول الداخلي المنشور تلقائياً في وقته.</p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
