"use client";
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaEditor, AttachmentsEditor, type Media, type Attachment } from "@/components/ui/asset-editors";
import { saveCampaignAssetsAction } from "@/lib/actions/campaigns";

/**
 * Edits a campaign's DEFAULT media/attachments — automatically merged into every
 * outgoing email in the campaign (unless a draft opts out). Ideal for a fixed
 * brochure/catalogue so auto-sent emails always carry it.
 */
export function CampaignAssetsEditor({
  campaignId,
  media,
  attachments,
}: {
  campaignId: string;
  media: Media[];
  attachments: Attachment[];
}) {
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <form
      action={async (fd) => {
        setPending(true);
        setSaved(false);
        await saveCampaignAssetsAction(fd);
        setPending(false);
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={campaignId} />
      <div>
        <div className="text-sm font-medium mb-1.5">وسائط افتراضية (صور/فيديو)</div>
        <MediaEditor initial={media} hint="تظهر داخل كل رسالة في هذه الحملة تلقائياً. ارفع من الجهاز أو ألصق رابطاً." />
      </div>
      <div>
        <div className="text-sm font-medium mb-1.5">مرفقات افتراضية (ملفات)</div>
        <AttachmentsEditor initial={attachments} hint="تُرفَق بكل رسالة في الحملة (البروشور/الكتالوج). يمكن لأي مسودة إلغاء وراثتها." />
      </div>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          حفظ المرفقات الافتراضية
        </Button>
        {saved ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
            <Check className="size-3" />تم الحفظ
          </span>
        ) : null}
      </div>
    </form>
  );
}
