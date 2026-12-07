"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";

type Template = { id: string; name: string; subject: string; body: string; language: string };

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function TemplatesEditor({ initial }: { initial: Template[] }) {
  const [rows, setRows] = useState<Template[]>(initial);

  const update = (i: number, patch: Partial<Template>) =>
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  const add = () => setRows((r) => [...r, { id: uid(), name: "", subject: "", body: "", language: "ar" }]);
  const remove = (i: number) => setRows((r) => r.filter((_, idx) => idx !== i));

  const clean = rows.filter((r) => r.name.trim()).map((r) => ({ ...r, id: r.id || uid() }));

  return (
    <div className="space-y-3">
      <input type="hidden" name="emailTemplates" value={JSON.stringify(clean)} />
      {rows.map((row, i) => (
        <div key={row.id || i} className="rounded-lg border border-border p-3 space-y-2.5 relative">
          <div className="flex items-center gap-2">
            <Input
              value={row.name}
              onChange={(e) => update(i, { name: e.target.value })}
              placeholder="اسم القالب (مثال: تعريف أولي — لوجستيات)"
              className="font-medium"
            />
            <Select value={row.language} onChange={(e) => update(i, { language: e.target.value })} className="w-24 shrink-0">
              <option value="ar">عربي</option>
              <option value="en">EN</option>
            </Select>
            <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)} aria-label="حذف" className="shrink-0 text-muted-foreground hover:text-destructive">
              <Trash2 className="size-4" />
            </Button>
          </div>
          <Field label="الموضوع"><Input value={row.subject} onChange={(e) => update(i, { subject: e.target.value })} placeholder="موضوع الرسالة" /></Field>
          <Field label="المحتوى (HTML)"><Textarea value={row.body} onChange={(e) => update(i, { body: e.target.value })} rows={4} dir="auto" placeholder="نص الرسالة. استخدمه كنقطة بداية ثم خصّصه لكل شركة." /></Field>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={add}>
        <Plus className="size-4" />إضافة قالب
      </Button>
      <p className="text-xs text-muted-foreground leading-relaxed">
        قوالب جاهزة لتسريع إعداد الرسائل. تظهر كقائمة اختيار في محرّر الرسالة، ويقرأها Claude كنقطة انطلاق — مع تخصيصها دائماً لكل شركة.
      </p>
    </div>
  );
}
