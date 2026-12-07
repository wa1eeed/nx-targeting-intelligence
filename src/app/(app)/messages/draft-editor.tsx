"use client";
import { useState } from "react";
import { Pencil, Plus, Trash2, Image as ImageIcon, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UploadButton, type Uploaded } from "@/components/ui/upload-button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createDraftAction, editDraftAction } from "@/lib/actions/emails";

type Media = { type: "image" | "video"; url: string; caption?: string };

function MediaEditor({ initial }: { initial: Media[] }) {
  const [rows, setRows] = useState<Media[]>(initial);
  const add = () => setRows((r) => [...r, { type: "image", url: "", caption: "" }]);
  const upd = (i: number, p: Partial<Media>) => setRows((r) => r.map((x, idx) => (idx === i ? { ...x, ...p } : x)));
  const del = (i: number) => setRows((r) => r.filter((_, idx) => idx !== i));
  const clean = rows.filter((r) => r.url.trim());
  const onUploaded = (f: Uploaded) =>
    setRows((r) => [...r, { type: f.kind === "video" ? "video" : "image", url: f.url, caption: "" }]);
  return (
    <div className="space-y-2">
      <input type="hidden" name="media" value={JSON.stringify(clean)} />
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          <Select value={row.type} onChange={(e) => upd(i, { type: e.target.value as any })} className="w-24 shrink-0">
            <option value="image">صورة</option>
            <option value="video">فيديو</option>
          </Select>
          <Input value={row.url} onChange={(e) => upd(i, { url: e.target.value })} placeholder="رابط الوسيط (https://…)" dir="ltr" className="flex-1" />
          <Input value={row.caption ?? ""} onChange={(e) => upd(i, { caption: e.target.value })} placeholder="تعليق" className="w-28" />
          <Button type="button" variant="ghost" size="icon" onClick={() => del(i)} className="shrink-0 text-muted-foreground hover:text-destructive">
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={add}><Plus className="size-4" />إضافة رابط</Button>
        <UploadButton folder="media" accept="image/*,video/*" label="رفع صورة/فيديو" onUploaded={onUploaded} />
      </div>
      <p className="text-[11px] text-muted-foreground">ارفع من جهازك ويُخزَّن على R2 برابط عام، أو ألصق رابطاً. الصور تظهر داخل الرسالة والفيديو كرابط قابل للضغط.</p>
    </div>
  );
}

type Attachment = { filename: string; url: string };

function AttachmentsEditor({ initial }: { initial: Attachment[] }) {
  const [rows, setRows] = useState<Attachment[]>(initial);
  const add = () => setRows((r) => [...r, { filename: "", url: "" }]);
  const upd = (i: number, p: Partial<Attachment>) => setRows((r) => r.map((x, idx) => (idx === i ? { ...x, ...p } : x)));
  const del = (i: number) => setRows((r) => r.filter((_, idx) => idx !== i));
  const clean = rows.filter((r) => r.url.trim() && r.filename.trim());
  const onUploaded = (f: Uploaded) => setRows((r) => [...r, { filename: f.filename, url: f.url }]);
  return (
    <div className="space-y-2">
      <input type="hidden" name="attachments" value={JSON.stringify(clean)} />
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input value={row.filename} onChange={(e) => upd(i, { filename: e.target.value })} placeholder="اسم الملف (report.pdf)" className="w-40" />
          <Input value={row.url} onChange={(e) => upd(i, { url: e.target.value })} placeholder="رابط الملف (https://…)" dir="ltr" className="flex-1" />
          <Button type="button" variant="ghost" size="icon" onClick={() => del(i)} className="shrink-0 text-muted-foreground hover:text-destructive">
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={add}><Plus className="size-4" />إضافة رابط</Button>
        <UploadButton folder="email" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" label="رفع ملف" onUploaded={onUploaded} />
      </div>
      <p className="text-[11px] text-muted-foreground">ارفع من جهازك ويُخزَّن على R2، أو ألصق رابطاً عاماً. يُرفَق الملف عند الإرسال عبر Resend.</p>
    </div>
  );
}

type Template = { id: string; name: string; subject: string; body: string; language: string };

type CreateInitial = {
  toEmail?: string;
  subject?: string;
  body?: string;
  companyId?: string;
  opportunityId?: string;
  campaignId?: string;
};

export function DraftEditor({
  mode,
  email,
  trigger,
  templates = [],
  initial,
}: {
  mode: "create" | "edit";
  email?: any;
  trigger?: React.ReactNode;
  templates?: Template[];
  /** Prefill + link a new draft (e.g. created from an opportunity). */
  initial?: CreateInitial;
}) {
  const [open, setOpen] = useState(false);
  const e = email ?? {};
  const action = mode === "edit" ? editDraftAction : createDraftAction;
  const media: Media[] = Array.isArray(e.media) ? e.media : [];
  const attachments: Attachment[] = Array.isArray(e.attachments) ? e.attachments : [];

  // Controlled so a template can prefill subject/body/language.
  const [subject, setSubject] = useState<string>(e.subject ?? initial?.subject ?? "");
  const [body, setBody] = useState<string>(e.body ?? initial?.body ?? "");
  const [language, setLanguage] = useState<string>(e.language ?? "ar");
  const applyTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    setSubject(t.subject);
    setBody(t.body);
    setLanguage(t.language || "ar");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" variant={mode === "edit" ? "outline" : "default"}>
            <Pencil className="size-4" />{mode === "edit" ? "تعديل" : "رسالة جديدة"}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "edit" ? "تعديل الرسالة" : "رسالة جديدة"}</DialogTitle>
          <DialogDescription>
            {mode === "edit"
              ? "تعديل رسالة معتمدة يعيدها لمسودة لإعادة الاعتماد قبل الإرسال."
              : "أنشئ مسودة. لا تُرسل حتى تُعتمد."}
          </DialogDescription>
        </DialogHeader>
        <form action={async (fd) => { await action(fd); setOpen(false); }} className="space-y-3 max-h-[70vh] overflow-y-auto pl-1">
          {mode === "edit" ? <input type="hidden" name="id" value={e.id} /> : null}
          {mode === "create" && templates.length ? (
            <Field label="ابدأ من قالب (اختياري)">
              <Select defaultValue="" onChange={(ev) => applyTemplate(ev.target.value)}>
                <option value="">— بدون قالب —</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </Select>
            </Field>
          ) : null}
          {mode === "create" ? (
            <>
              {initial?.companyId ? <input type="hidden" name="companyId" value={initial.companyId} /> : null}
              {initial?.opportunityId ? <input type="hidden" name="opportunityId" value={initial.opportunityId} /> : null}
              {initial?.campaignId ? <input type="hidden" name="campaignId" value={initial.campaignId} /> : null}
              <Field label="إلى (بريد)"><Input name="toEmail" type="email" dir="ltr" defaultValue={initial?.toEmail ?? ""} required /></Field>
            </>
          ) : null}
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <Field label="الموضوع"><Input name="subject" value={subject} onChange={(ev) => setSubject(ev.target.value)} required /></Field>
            <Field label="اللغة">
              <Select name="language" value={language} onChange={(ev) => setLanguage(ev.target.value)} className="w-24">
                <option value="ar">عربي</option>
                <option value="en">EN</option>
              </Select>
            </Field>
          </div>
          <Field label="المحتوى (HTML)"><Textarea name="body" value={body} onChange={(ev) => setBody(ev.target.value)} rows={6} dir="auto" /></Field>

          <div>
            <div className="text-sm font-medium mb-1.5">الوسائط (صور/فيديو)</div>
            <MediaEditor initial={media} />
          </div>

          <div>
            <div className="text-sm font-medium mb-1.5">المرفقات (ملفات)</div>
            <AttachmentsEditor initial={attachments} />
          </div>

          <details className="rounded-lg border border-border p-3" open>
            <summary className="text-sm font-medium cursor-pointer">التحليل والنصائح (تظهر تحت الرسالة)</summary>
            <div className="space-y-3 mt-3">
              <Field label="سبب اختيار اللغة"><Textarea name="languageReason" defaultValue={e.languageReason ?? ""} rows={2} /></Field>
              <Field label="تحليل وضع الشركة"><Textarea name="companyAnalysis" defaultValue={e.companyAnalysis ?? ""} rows={2} /></Field>
              <Field label="سبب اختيار الصيغة/النبرة"><Textarea name="formatRationale" defaultValue={e.formatRationale ?? ""} rows={2} /></Field>
              <Field label="نصائح الاستهداف"><Textarea name="targetingAdvice" defaultValue={e.targetingAdvice ?? ""} rows={2} /></Field>
              <Field label="سبب الاستهداف"><Input name="targetingReason" defaultValue={e.targetingReason ?? ""} /></Field>
            </div>
          </details>

          <div className="flex gap-2 pt-1">
            <Button type="submit">{mode === "edit" ? "حفظ" : "إنشاء المسودة"}</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
