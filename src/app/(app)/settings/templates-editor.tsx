"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { saveEmailTemplatesAction, saveLearningsAction } from "@/lib/actions/settings";
import { formatDate } from "@/lib/utils";

type Template = { id: string; name: string; subject: string; body: string; language: string };
type Lesson = { note: string; context?: string | null; at?: string };

/** Wave 6: templates editor + lessons viewer/editor in Settings.
 *  Both were stored JSON with no UI; Claude reads them via MCP. */
export function TemplatesEditor({ initial }: { initial: Template[] }) {
  const [list, setList] = useState<Template[]>(initial);
  const [q, setQ] = useState("");
  const shown = list.map((t, i) => ({ t, i })).filter(({ t }) => !q || `${t.name} ${t.subject}`.includes(q));
  const patch = (i: number, k: keyof Template, v: string) => setList((l) => l.map((t, j) => (j === i ? { ...t, [k]: v } : t)));
  return (
    <form action={saveEmailTemplatesAction} className="space-y-4">
      <input type="hidden" name="emailTemplates" value={JSON.stringify(list)} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 sm:min-w-[14rem] flex-1">
          <Field label="بحث في القوالب" htmlFor="tpl-q"><Input id="tpl-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو الموضوع…" /></Field>
        </div>
        <Button type="button" variant="outline" onClick={() => setList((l) => [{ id: `tpl-${Date.now()}`, name: "", subject: "", body: "", language: "ar" }, ...l])}>
          <Plus className="size-4" />قالب جديد
        </Button>
      </div>
      {shown.length ? shown.map(({ t, i }) => (
        <div key={t.id} className="space-y-3 rounded-2xl border border-border/70 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="اسم القالب" htmlFor={`tpl-name-${t.id}`}><Input id={`tpl-name-${t.id}`} value={t.name} onChange={(e) => patch(i, "name", e.target.value)} required /></Field>
            <Field label="اللغة" htmlFor={`tpl-lang-${t.id}`}>
              <Select id={`tpl-lang-${t.id}`} value={t.language} onChange={(e) => patch(i, "language", e.target.value)}>
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </Select>
            </Field>
          </div>
          <Field label="موضوع البريد" htmlFor={`tpl-subj-${t.id}`}><Input id={`tpl-subj-${t.id}`} value={t.subject} onChange={(e) => patch(i, "subject", e.target.value)} dir="auto" /></Field>
          <Field label="نص القالب" htmlFor={`tpl-body-${t.id}`}><Textarea id={`tpl-body-${t.id}`} value={t.body} onChange={(e) => patch(i, "body", e.target.value)} rows={5} dir="auto" /></Field>
          <Button type="button" variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10"
            onClick={() => setList((l) => l.filter((_, j) => j !== i))}>
            <Trash2 className="size-4" />حذف القالب (يُحفظ الحذف عند «حفظ القوالب»)
          </Button>
        </div>
      )) : <p className="text-sm text-muted-foreground">{q ? "ما لقينا قالب يطابق بحثك." : "لا قوالب بعد — أضف قالباً أو اطلب من Claude إنشاءه."}</p>}
      <Button type="submit">حفظ القوالب ({list.length})</Button>
    </form>
  );
}

export function LessonsEditor({ initial }: { initial: Lesson[] }) {
  const [list, setList] = useState<Lesson[]>(initial);
  const [q, setQ] = useState("");
  const shown = list.map((l, i) => ({ l, i })).filter(({ l }) => !q || `${l.note} ${l.context ?? ""}`.includes(q));
  return (
    <form action={saveLearningsAction} className="space-y-4">
      <input type="hidden" name="learnings" value={JSON.stringify(list)} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 sm:min-w-[14rem] flex-1">
          <Field label="بحث في الدروس" htmlFor="lesson-q"><Input id="lesson-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث…" /></Field>
        </div>
        <Button type="button" variant="outline" onClick={() => setList((l) => [{ note: "", context: null, at: new Date().toISOString() }, ...l])}>
          <Plus className="size-4" />درس جديد
        </Button>
      </div>
      {shown.length ? shown.map(({ l, i }) => (
        <div key={i} className="space-y-2 rounded-2xl border border-border/70 p-4">
          <Field label={`الدرس${l.at ? ` — ${formatDate(l.at)}` : ""}`} htmlFor={`lesson-${i}`}>
            <Textarea id={`lesson-${i}`} value={l.note} rows={2} dir="auto"
              onChange={(e) => setList((x) => x.map((y, j) => (j === i ? { ...y, note: e.target.value } : y)))} />
          </Field>
          {l.context ? <p className="text-[13px] text-muted-foreground">السياق: {l.context}</p> : null}
          <Button type="button" variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10"
            onClick={() => setList((x) => x.filter((_, j) => j !== i))}>
            <Trash2 className="size-4" />حذف الدرس (يُحفظ عند «حفظ الدروس»)
          </Button>
        </div>
      )) : <p className="text-sm text-muted-foreground">{q ? "ما لقينا شي يطابق بحثك." : "لا دروس مسجلة بعد — Claude يضيفها من نتائج الجولات."}</p>}
      <Button type="submit">حفظ الدروس ({list.length})</Button>
    </form>
  );
}
