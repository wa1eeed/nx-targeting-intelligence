"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { UploadButton, type Uploaded } from "@/components/ui/upload-button";

export type Media = { type: "image" | "video"; url: string; caption?: string };
export type Attachment = { filename: string; url: string };

/** Rows of media (image/video) with upload-to-R2 + a hidden JSON field `name`. */
export function MediaEditor({
  initial,
  name = "media",
  hint,
}: {
  initial: Media[];
  name?: string;
  hint?: string;
}) {
  const [rows, setRows] = useState<Media[]>(initial);
  const add = () => setRows((r) => [...r, { type: "image", url: "", caption: "" }]);
  const upd = (i: number, p: Partial<Media>) => setRows((r) => r.map((x, idx) => (idx === i ? { ...x, ...p } : x)));
  const del = (i: number) => setRows((r) => r.filter((_, idx) => idx !== i));
  const clean = rows.filter((r) => r.url.trim());
  const onUploaded = (f: Uploaded) =>
    setRows((r) => [...r, { type: f.kind === "video" ? "video" : "image", url: f.url, caption: "" }]);
  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={JSON.stringify(clean)} />
      {rows.map((row, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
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
      <p className="text-xs text-muted-foreground">{hint ?? "ارفع من جهازك ويُخزَّن على R2 برابط عام، أو ألصق رابطاً. الصور تظهر داخل الرسالة والفيديو كرابط."}</p>
    </div>
  );
}

/** Rows of file attachments with upload-to-R2 + a hidden JSON field `name`. */
export function AttachmentsEditor({
  initial,
  name = "attachments",
  hint,
}: {
  initial: Attachment[];
  name?: string;
  hint?: string;
}) {
  const [rows, setRows] = useState<Attachment[]>(initial);
  const add = () => setRows((r) => [...r, { filename: "", url: "" }]);
  const upd = (i: number, p: Partial<Attachment>) => setRows((r) => r.map((x, idx) => (idx === i ? { ...x, ...p } : x)));
  const del = (i: number) => setRows((r) => r.filter((_, idx) => idx !== i));
  const clean = rows.filter((r) => r.url.trim() && r.filename.trim());
  const onUploaded = (f: Uploaded) => setRows((r) => [...r, { filename: f.filename, url: f.url }]);
  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={JSON.stringify(clean)} />
      {rows.map((row, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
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
      <p className="text-xs text-muted-foreground">{hint ?? "ارفع من جهازك ويُخزَّن على R2، أو ألصق رابطاً عاماً. يُرفَق عند الإرسال عبر Resend."}</p>
    </div>
  );
}
