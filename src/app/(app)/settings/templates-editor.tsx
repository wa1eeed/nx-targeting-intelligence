"use client";
import { useState } from "react";
import { Plus, Trash2, Check, X, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { saveEmailTemplatesAction, saveLearningsAction } from "@/lib/actions/settings";
import { formatDateTime } from "@/lib/utils";
import { normalizeLessons, LESSON_STATUS_AR, type Lesson } from "@/lib/lessons";

type Template = { id: string; name: string; subject: string; body: string; language: string };

/**
 * قوالب الرسائل: reference texts the AI reads in the workspace context
 * before writing. They are never sent by themselves and have no usage
 * counter — journey steps in each campaign are the sending templates.
 */
export function TemplatesEditor({ initial }: { initial: Template[] }) {
  const [list, setList] = useState<Template[]>(initial);
  const [q, setQ] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const shown = list.map((t, i) => ({ t, i })).filter(({ t }) => !q || `${t.name} ${t.subject}`.includes(q));
  const patch = (i: number, k: keyof Template, v: string) => setList((l) => l.map((t, j) => (j === i ? { ...t, [k]: v } : t)));
  return (
    <form action={saveEmailTemplatesAction} className="space-y-4">
      <input type="hidden" name="emailTemplates" value={JSON.stringify(list)} />
      <p className="rounded-xl bg-primary/5 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground ring-1 ring-primary/10">
        <b className="text-foreground">وش هذي القوالب؟</b> نصوص مرجعية يقرأها الذكاء الاصطناعي قبل ما يكتب رسالة،
        فيستفيد من صياغتها. ما تنرسل لحالها أبداً، وقوالب خطوات الرحلة اللي تنرسل فعلاً مكانها داخل كل حملة.
        عندك {list.length} قالب.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 sm:min-w-[14rem] flex-1">
          <Field label="بحث في القوالب" htmlFor="tpl-q"><Input id="tpl-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو الموضوع…" /></Field>
        </div>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => setList((l) => [{ id: `tpl-${Date.now()}`, name: "", subject: "", body: "", language: "ar" }, ...l])}>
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
          {previewId === t.id ? (
            <div className="rounded-xl border border-border bg-muted/30 p-3.5" dir={t.language === "en" ? "ltr" : "rtl"}>
              <div className="text-sm font-bold">{t.subject || "(بدون موضوع)"}</div>
              <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground">{t.body || "(بدون نص)"}</p>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setPreviewId(previewId === t.id ? null : t.id)}>
              <Eye className="size-4" />{previewId === t.id ? "إخفاء المعاينة" : "معاينة"}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10"
              onClick={() => setList((l) => l.filter((_, j) => j !== i))}>
              <Trash2 className="size-4" />حذف القالب (يُحفظ الحذف عند «حفظ القوالب»)
            </Button>
          </div>
        </div>
      )) : <p className="text-sm text-muted-foreground">{q ? "ما لقينا قالب يطابق بحثك." : "لا قوالب بعد. أضف قالباً إذا عندك صياغة تبي الذكاء الاصطناعي يرجع لها، أو اتركها فاضية — الرسائل تنكتب من دليل الرسائل وبيانات كل عميل محتمل."}</p>}
      <Button type="submit" className="min-h-11">حفظ القوالب ({list.length})</Button>
    </form>
  );
}

/**
 * الدروس: AI proposes lessons from real outcomes with a source; nothing
 * applies until the owner approves here. Legacy lessons (no source/status)
 * show as «اقتراح غير معتمد» and are not applied.
 */
export function LessonsEditor({ initial }: { initial: unknown[] }) {
  const [list, setList] = useState<Lesson[]>(() => normalizeLessons(initial));
  const [q, setQ] = useState("");
  const shown = list.map((l, i) => ({ l, i })).filter(({ l }) => !q || `${l.note} ${l.context ?? ""} ${l.source ?? ""}`.includes(q));
  const pending = list.filter((l) => l.status === "pending").length;
  const approved = list.filter((l) => l.status === "approved").length;
  const setStatus = (i: number, status: Lesson["status"]) =>
    setList((x) => x.map((y, j) => (j === i ? { ...y, status } : y)));
  return (
    <form action={saveLearningsAction} className="space-y-4">
      <input type="hidden" name="learnings" value={JSON.stringify(list)} />
      <p className="rounded-xl bg-primary/5 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground ring-1 ring-primary/10">
        <b className="text-foreground">كيف تشتغل الدروس؟</b> الذكاء الاصطناعي يقترح درساً من نتيجة حقيقية
        (رد أو نقر أو اجتماع) مع مصدره، ويوصلك هنا «اقتراح غير معتمد». ما ينطبق على أي استهداف أو رسالة
        إلا إذا اعتمدته أنت، والمعتمد بس هو اللي يقرأه الذكاء قبل الشغل الجاي.
        عندك {pending} بانتظار قرارك و{approved} معتمد.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 sm:min-w-[14rem] flex-1">
          <Field label="بحث في الدروس" htmlFor="lesson-q"><Input id="lesson-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث…" /></Field>
        </div>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => setList((l) => [{ note: "", context: null, at: new Date().toISOString(), source: "أضافه المالك", confidence: null, status: "approved" }, ...l])}>
          <Plus className="size-4" />درس مني
        </Button>
      </div>
      {shown.length ? shown.map(({ l, i }) => (
        <div key={i} className="space-y-2.5 rounded-2xl border border-border/70 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={l.status === "approved" ? "success" : l.status === "rejected" ? "danger" : "warning"}>
              {LESSON_STATUS_AR[l.status]}
            </Badge>
            <span className="text-[13px] text-muted-foreground">
              {l.source ? <>المصدر: {l.source} · </> : <>بدون مصدر مسجل · </>}
              <span dir="ltr" className="tabular-nums">{formatDateTime(l.at)}</span>
              {l.confidence !== null ? <> · ثقة المقترح {l.confidence}%</> : null}
            </span>
          </div>
          <Field label="نص الدرس" htmlFor={`lesson-${i}`}>
            <Textarea id={`lesson-${i}`} value={l.note} rows={2} dir="auto"
              onChange={(e) => setList((x) => x.map((y, j) => (j === i ? { ...y, note: e.target.value } : y)))} />
          </Field>
          {l.context ? <p className="text-[13px] text-muted-foreground">السياق: {l.context}</p> : null}
          <div className="flex flex-wrap gap-2">
            {l.status !== "approved" ? (
              <Button type="button" className="min-h-11" onClick={() => setStatus(i, "approved")}>
                <Check className="size-4" />اعتماد الدرس
              </Button>
            ) : null}
            {l.status !== "rejected" ? (
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setStatus(i, "rejected")}>
                <X className="size-4" />رفض
              </Button>
            ) : null}
            <Button type="button" variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10"
              onClick={() => setList((x) => x.filter((_, j) => j !== i))}>
              <Trash2 className="size-4" />حذف (يُحفظ عند «حفظ الدروس»)
            </Button>
          </div>
        </div>
      )) : <p className="text-sm text-muted-foreground">{q ? "ما لقينا شي يطابق بحثك." : "لا دروس بعد. إذا طلعت نتيجة تستاهل، الذكاء الاصطناعي بيقترح درساً بمصدره هنا وينتظر اعتمادك."}</p>}
      <Button type="submit" className="min-h-11">حفظ الدروس وقراراتي ({list.length})</Button>
    </form>
  );
}
