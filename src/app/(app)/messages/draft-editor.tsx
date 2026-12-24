"use client";
import { useRef, useState } from "react";
import { Pencil, Braces } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { MediaEditor, AttachmentsEditor } from "@/components/ui/asset-editors";
import { TestSendButton } from "./test-send-button";
import { MERGE_TAGS } from "@/lib/merge-tags";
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
type Attachment = { filename: string; url: string };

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
  const campaignId: string | undefined = e.campaignId ?? initial?.campaignId;
  const inheritDefault: boolean = e.inheritCampaignAssets ?? true;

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

  // Merge-tag insertion: drop {{tag}} at the cursor of whichever field is active.
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [focusTarget, setFocusTarget] = useState<"subject" | "body">("body");
  const insertTag = (key: string) => {
    const tag = `{{${key}}}`;
    const el = focusTarget === "subject" ? subjectRef.current : bodyRef.current;
    const val = focusTarget === "subject" ? subject : body;
    const set = focusTarget === "subject" ? setSubject : setBody;
    const start = el?.selectionStart ?? val.length;
    const end = el?.selectionEnd ?? start;
    const next = val.slice(0, start) + tag + val.slice(end);
    set(next);
    requestAnimationFrame(() => {
      el?.focus();
      const c = start + tag.length;
      el?.setSelectionRange(c, c);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" variant={mode === "edit" ? "outline" : "default"} className="min-h-11">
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
            <Field label="الموضوع" htmlFor="draft-subject"><Input id="draft-subject" ref={subjectRef} name="subject" value={subject} onChange={(ev) => setSubject(ev.target.value)} onFocus={() => setFocusTarget("subject")} required /></Field>
            <Field label="اللغة">
              <Select name="language" value={language} onChange={(ev) => setLanguage(ev.target.value)} className="w-24">
                <option value="ar">عربي</option>
                <option value="en">EN</option>
              </Select>
            </Field>
          </div>
          <Field label="المحتوى (HTML)" htmlFor="draft-body"><Textarea id="draft-body" ref={bodyRef} name="body" value={body} onChange={(ev) => setBody(ev.target.value)} onFocus={() => setFocusTarget("body")} rows={6} dir="auto" /></Field>

          <div className="rounded-lg border border-dashed border-border/70 bg-muted/20 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground mb-1.5">
              <Braces className="size-3.5 text-primary" />حقول الدمج — تُدرَج في {focusTarget === "subject" ? "الموضوع" : "المحتوى"} وتُستبدل بقيمها عند الإرسال
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MERGE_TAGS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => insertTag(t.key)}
                  title={`مثال: ${t.example}`}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium hover:border-primary/40 hover:bg-accent transition-colors"
                >
                  <span className="font-mono text-primary">{`{{${t.key}}}`}</span>
                  <span className="text-muted-foreground">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-sm font-medium mb-1.5">الوسائط (صور/فيديو)</div>
            <MediaEditor initial={media} />
          </div>

          <div>
            <div className="text-sm font-medium mb-1.5">المرفقات (ملفات)</div>
            <AttachmentsEditor initial={attachments} />
          </div>

          {campaignId ? (
            <label className="flex items-start gap-2 text-xs cursor-pointer rounded-lg border border-border p-2.5">
              <input type="checkbox" name="inheritCampaignAssets" defaultChecked={inheritDefault} className="size-4 mt-0.5 accent-[hsl(var(--primary))]" />
              <span>
                أرفِق تلقائياً المرفقات الافتراضية لهذه الحملة (البروشور/الكتالوج) مع هذه الرسالة.
                <span className="block text-muted-foreground mt-0.5">ألغِ التحديد لإرسال هذه المسودة بمرفقاتها وحدها دون مرفقات الحملة.</span>
              </span>
            </label>
          ) : null}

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

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button type="submit">{mode === "edit" ? "حفظ" : "إنشاء المسودة"}</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
            {mode === "edit" && e.id ? (
              <div className="ms-auto">
                <TestSendButton emailId={e.id} />
              </div>
            ) : null}
          </div>
          {mode === "edit" && e.id ? (
            <p className="text-[11px] text-muted-foreground -mt-1">«اختبار» يرسل نسخة بالشكل النهائي (مع مرفقات الحملة) إلى بريدك دون المساس بالمسودة. احفظ تعديلاتك أولاً لتظهر في الاختبار.</p>
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  );
}
