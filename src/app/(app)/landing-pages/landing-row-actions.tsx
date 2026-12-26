"use client";

import { useState } from "react";
import { Globe, EyeOff, Trash2, Link2, Bot, Copy, Check, SearchCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Input, Textarea, Field } from "@/components/ui/input";
import { setLandingStatusFormAction, deleteLandingPageFormAction, duplicateLandingPageAction, saveLandingSeoAction } from "@/lib/actions/landing-pages";

function CopyBtn({ text, label, icon }: { text: string; label: string; icon: React.ReactNode }) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" size="sm" variant="outline" className="min-h-11"
      onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* clipboard unavailable */ } }}>
      {done ? <Check className="size-4" /> : icon}
      {done ? "نُسخ" : label}
    </Button>
  );
}

/** Wave 6: copy public link, copy Claude request (with id), duplicate,
 *  SEO editor, publish (gate-enforced server-side)/unpublish/delete. */
export function LandingRowActions({ id, status, title, slug, publicUrl, claudeRequest, seoTitle, seoDescription, ogImage, blockers }: {
  id: string; status: string; title: string; slug: string; publicUrl: string;
  claudeRequest: string; seoTitle?: string | null; seoDescription?: string | null;
  ogImage?: string | null; blockers: string[];
}) {
  const published = status === "published";
  const [seoOpen, setSeoOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <CopyBtn text={publicUrl} label="نسخ الرابط" icon={<Link2 className="size-4" />} />
      <CopyBtn text={claudeRequest} label="انسخ طلب التصميم" icon={<Bot className="size-4" />} />
      <Dialog open={seoOpen} onOpenChange={setSeoOpen}>
        <DialogTrigger asChild>
          <Button type="button" size="sm" variant="outline" className="min-h-11"><SearchCheck className="size-4" />SEO</Button>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>بيانات SEO — {title}</DialogTitle>
            <DialogDescription>عنوان ووصف محركات البحث والمشاركة. الرابط العام: <span dir="ltr">/landing/{slug}</span></DialogDescription>
          </DialogHeader>
          <form action={async (fd) => { await saveLandingSeoAction(fd); setSeoOpen(false); }} className="space-y-3">
            <input type="hidden" name="id" value={id} />
            <Field label="عنوان الصفحة" htmlFor={`lp-title-${id}`}><Input id={`lp-title-${id}`} name="title" defaultValue={title} /></Field>
            <Field label="العنوان اللي يطلع في البحث" htmlFor={`lp-seo-${id}`}><Input id={`lp-seo-${id}`} name="seoTitle" defaultValue={seoTitle ?? ""} placeholder={title} /></Field>
            <Field label="الوصف اللي يطلع في البحث" htmlFor={`lp-desc-${id}`}><Textarea id={`lp-desc-${id}`} name="seoDescription" defaultValue={seoDescription ?? ""} rows={3} /></Field>
            <Field label="رابط صورة المشاركة" htmlFor={`lp-og-${id}`}><Input id={`lp-og-${id}`} name="ogImage" dir="ltr" defaultValue={ogImage ?? ""} placeholder="https://…" /></Field>
            <div className="flex gap-2">
              <Button type="submit">احفظ</Button>
              <Button type="button" variant="ghost" onClick={() => setSeoOpen(false)}>إلغاء</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <form action={duplicateLandingPageAction}>
        <input type="hidden" name="id" value={id} />
        <Button type="submit" size="sm" variant="outline" className="min-h-11"><Copy className="size-4" />تكرار</Button>
      </form>
      <ConfirmAction
        action={setLandingStatusFormAction}
        fields={{ id, status: published ? "draft" : "published" }}
        title={published ? `إلغاء نشر «${title}»` : `نشر «${title}»`}
        consequence={published
          ? "تصبح الصفحة غير متاحة للعامة فوراً (رابطها يعيد 404) حتى تعيد نشرها."
          : blockers.length
            ? `بوابة النشر ستمنع النشر: ${blockers.join(" ")}`
            : "تصبح الصفحة عامة على رابطها فوراً لأي زائر، مع نموذج التقاط عملاء أسفلها."}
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
        consequence="تُحذف الصفحة نهائياً مع رابطها ومشاهداتها وعملائها الملتقطين. ما تقدر ترجعها."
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
