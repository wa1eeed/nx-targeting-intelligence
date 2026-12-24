"use client";
import { useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { MediaEditor } from "@/components/ui/asset-editors";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { saveSocialPostAction } from "@/lib/actions/social";

type Post = any;

export function PostEditor({ post, trigger }: { post?: Post; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const mode = post ? "edit" : "create";
  const media = Array.isArray(post?.media) ? post.media : [];
  const hashtags = Array.isArray(post?.hashtags) ? post.hashtags.join(" ") : "";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm">
            <Plus className="size-4" />منشور جديد
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "edit" ? "تعديل المنشور" : "منشور سوشال جديد"}</DialogTitle>
          <DialogDescription>
            النشر من المنصة متاح لتيك توك فقط؛ بقية المنصات تُحفظ كمسودات للتنظيم وتنشرها يدوياً. يُحفظ كمسودة للمراجعة.
          </DialogDescription>
        </DialogHeader>
        <form action={async (fd) => { await saveSocialPostAction(fd); setOpen(false); }} className="space-y-3 max-h-[70vh] overflow-y-auto pl-1">
          {mode === "edit" ? <input type="hidden" name="id" value={post.id} /> : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="المنصة">
              <Select name="platform" defaultValue={post?.platform ?? "tiktok"}>
                <option value="tiktok">تيك توك (نشر من المنصة)</option>
                <option value="instagram">إنستغرام (مسودة فقط — نشر يدوي)</option>
                <option value="snapchat">سناب شات (مسودة فقط — نشر يدوي)</option>
                <option value="x">X (مسودة فقط — نشر يدوي)</option>
              </Select>
            </Field>
            <Field label="نوع المحتوى">
              <Select name="kind" defaultValue={post?.kind ?? "slideshow"}>
                <option value="slideshow">سلايدات صور</option>
                <option value="video">فيديو</option>
                <option value="image">صورة واحدة</option>
              </Select>
            </Field>
          </div>
          <Field label="عنوان داخلي (اختياري)"><Input name="title" defaultValue={post?.title ?? ""} placeholder="للتنظيم الداخلي فقط" /></Field>
          <Field label="النص (caption)"><Textarea name="caption" defaultValue={post?.caption ?? ""} rows={5} dir="auto" placeholder="اكتب نص المنشور الجذّاب…" /></Field>
          <Field label="الهاشتاقات (مفصولة بمسافة)"><Input name="hashtags" defaultValue={hashtags} dir="ltr" placeholder="#نقل #لوجستيك #السعودية" /></Field>
          <div>
            <div className="text-sm font-medium mb-1.5">الوسائط (صور السلايدات بالترتيب / الفيديو)</div>
            <MediaEditor initial={media} />
          </div>
          {post?.companyId ? <input type="hidden" name="companyId" value={post.companyId} /> : null}
          {post?.opportunityId ? <input type="hidden" name="opportunityId" value={post.opportunityId} /> : null}
          {post?.campaignId ? <input type="hidden" name="campaignId" value={post.campaignId} /> : null}
          <div className="flex items-center gap-2 pt-1">
            <Button type="submit">{mode === "edit" ? "حفظ" : "إنشاء المسودة"}</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
