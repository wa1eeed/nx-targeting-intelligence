"use client";

import { Globe, EyeOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { setLandingStatusFormAction, deleteLandingPageFormAction } from "@/lib/actions/landing-pages";

/** Wave 5: publish/unpublish/delete all confirm first, with consequences. */
export function LandingRowActions({ id, status, title }: { id: string; status: string; title: string }) {
  const published = status === "published";
  return (
    <div className="flex items-center gap-1.5">
      <ConfirmAction
        action={setLandingStatusFormAction}
        fields={{ id, status: published ? "draft" : "published" }}
        title={published ? `إلغاء نشر «${title}»` : `نشر «${title}»`}
        consequence={
          published
            ? "تصبح الصفحة غير متاحة للعامة فوراً (رابطها يعيد 404) حتى تعيد نشرها."
            : "تصبح الصفحة عامة على رابطها فوراً لأي زائر يملك الرابط. تأكد أن محتواها جاهز للعملاء."
        }
        confirmLabel={published ? "نعم، ألغِ النشر" : "نعم، انشر"}
        trigger={
          <Button type="button" size="sm" variant={published ? "secondary" : "default"} className="min-h-11">
            {published ? <EyeOff className="size-4" /> : <Globe className="size-4" />}
            {published ? "إلغاء النشر" : "نشر"}
          </Button>
        }
      />
      <ConfirmAction
        action={deleteLandingPageFormAction}
        fields={{ id }}
        title={`حذف «${title}»`}
        consequence="تُحذف الصفحة نهائياً مع رابطها ومشاهداتها. لا يمكن التراجع."
        confirmLabel="نعم، احذف"
        variant="destructive"
        trigger={
          <Button type="button" size="icon" variant="ghost" className="size-11 text-destructive hover:bg-destructive/10" aria-label={`حذف ${title}`}>
            <Trash2 className="size-4" />
          </Button>
        }
      />
    </div>
  );
}
