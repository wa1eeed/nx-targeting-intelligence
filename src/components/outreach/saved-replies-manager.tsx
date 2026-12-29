"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Check, X, MessagesSquare } from "lucide-react";
import { createSavedReplyAction, updateSavedReplyAction, deleteSavedReplyAction } from "@/lib/actions/growth-complete";
import { REPLY_INTENT_LABEL } from "@/lib/growth";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select, Field } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SavedReplyItem } from "@/app/(app)/inbox/saved-replies";

/** Full CRUD for saved replies: add, edit, enable/disable, delete.
 *  These are copy/insert templates only — never auto-sent. */

const INTENTS = Object.entries(REPLY_INTENT_LABEL);

function ReplyForm({ initial, onDone, onCancel }: {
  initial?: SavedReplyItem; onDone: (msg: string) => void; onCancel: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [label, setLabel] = useState(initial?.label ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [intent, setIntent] = useState(initial?.intent ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    if (!label.trim() || !body.trim()) { setError("الاسم والنص مطلوبان — رد بلا نص ما ينفع."); return; }
    start(async () => {
      const fd = new FormData();
      fd.set("label", label.trim()); fd.set("body", body.trim()); fd.set("intent", intent);
      if (initial) fd.set("id", initial.id);
      try {
        const r: any = initial ? await updateSavedReplyAction(fd) : await createSavedReplyAction(fd);
        if (r?.ok === false) setError(r.error ?? "ما انحفظ الرد — حاول مرة ثانية.");
        else { router.refresh(); onDone(initial ? "حُفظ التعديل." : "أُضيف الرد الجاهز."); }
      } catch { setError("تعذّر الحفظ — حدّث الصفحة وحاول مرة ثانية."); }
    });
  };
  return (
    <div className="rounded-xl border border-primary/30 bg-primary/[0.03] p-3 space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="اسم الرد" htmlFor={`sr-label-${initial?.id ?? "new"}`}>
          <Input id={`sr-label-${initial?.id ?? "new"}`} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="مثال: السعر" className="min-h-11" />
        </Field>
        <Field label="يناسب نية" htmlFor={`sr-intent-${initial?.id ?? "new"}`}>
          <Select id={`sr-intent-${initial?.id ?? "new"}`} value={intent} onChange={(e) => setIntent(e.target.value)} className="min-h-11 w-full">
            <option value="">عام — لكل النيات</option>
            {INTENTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="نص الرد" htmlFor={`sr-body-${initial?.id ?? "new"}`}>
        <Textarea id={`sr-body-${initial?.id ?? "new"}`} value={body} onChange={(e) => setBody(e.target.value)} rows={3} dir="auto"
          placeholder="اكتبه بصوتك — بيظهر لك للنسخ أو الإدراج، وتعدّله قبل الإرسال." />
      </Field>
      {error ? <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] font-semibold text-destructive">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" className="min-h-11" disabled={pending} onClick={save}><Check className="size-4" aria-hidden />{initial ? "حفظ التعديل" : "إضافة الرد"}</Button>
        <Button type="button" size="sm" variant="ghost" className="min-h-11" disabled={pending} onClick={onCancel}><X className="size-4" aria-hidden />إلغاء</Button>
      </div>
    </div>
  );
}

export function SavedRepliesManager({ replies }: { replies: SavedReplyItem[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const act = (fn: () => Promise<any>, okText: string) => start(async () => {
    try {
      const r: any = await fn();
      if (r?.ok === false) setMsg(r.error ?? "ما تمت العملية.");
      else { setMsg(okText); router.refresh(); }
    } catch { setMsg("تعذّرت العملية — حدّث الصفحة."); }
  });
  const fdOf = (extra: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(extra)) f.set(k, v); return f; };

  return (
    <details className="mb-4 rounded-2xl border border-border/70 bg-card p-4 card-elev">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-lg">
        <MessagesSquare className="size-5 text-primary" aria-hidden />
        إدارة الردود الجاهزة
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold tabular-nums">{replies.filter((r) => r.active).length} مفعّل من {replies.length}</span>
        <span className="text-xs font-semibold text-muted-foreground">تظهر تحت كل رد، الأنسب لنيته أولاً — نسخ أو إدراج فقط، ما تُرسل من نفسها.</span>
      </summary>
      <div className="mt-3 space-y-2">
        {msg ? <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-[13px] font-semibold text-emerald-800 dark:text-emerald-200">{msg}</p> : null}
        {replies.length === 0 && !adding ? (
          <p className="rounded-xl bg-muted/40 px-4 py-3 text-sm leading-relaxed">ما فيه ردود جاهزة للحين. أضف أول رد وبيظهر تحت ردود العملاء للنسخ والإدراج.</p>
        ) : null}
        {replies.map((r) => editing === r.id ? (
          <ReplyForm key={r.id} initial={r} onCancel={() => setEditing(null)} onDone={(m) => { setEditing(null); setMsg(m); }} />
        ) : (
          <div key={r.id} className={cn("rounded-xl border p-3", r.active ? "border-border/70" : "border-dashed border-border opacity-70")}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold">{r.label}</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                {r.intent ? (REPLY_INTENT_LABEL[r.intent as keyof typeof REPLY_INTENT_LABEL] ?? r.intent) : "عام"}
              </span>
              {!r.active ? <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-800 dark:text-amber-300">موقوف — ما يظهر تحت الردود</span> : null}
              <span className="ms-auto flex flex-wrap gap-1.5">
                <Button type="button" size="sm" variant="outline" className="min-h-11" disabled={pending} onClick={() => { setEditing(r.id); setMsg(null); }}>
                  <Pencil className="size-4" aria-hidden />تعديل
                </Button>
                <Button type="button" size="sm" variant="ghost" className="min-h-11 border border-border" disabled={pending}
                  onClick={() => act(() => updateSavedReplyAction(fdOf({ id: r.id, active: r.active ? "0" : "1" })), r.active ? "أُوقف الرد — ما عاد يظهر." : "فُعّل الرد من جديد.")}>
                  {r.active ? "إيقاف" : "تفعيل"}
                </Button>
                {confirmDelete === r.id ? (
                  <>
                    <Button type="button" size="sm" variant="destructive" className="min-h-11" disabled={pending}
                      onClick={() => { setConfirmDelete(null); act(() => deleteSavedReplyAction(fdOf({ id: r.id })), "حُذف الرد الجاهز."); }}>
                      نعم، احذف نهائياً
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => setConfirmDelete(null)}>تراجع</Button>
                  </>
                ) : (
                  <Button type="button" size="sm" variant="ghost" className="min-h-11 text-destructive" disabled={pending} onClick={() => setConfirmDelete(r.id)}>
                    <Trash2 className="size-4" aria-hidden />حذف
                  </Button>
                )}
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground" dir="auto">{r.body}</p>
          </div>
        ))}
        {adding ? (
          <ReplyForm onCancel={() => setAdding(false)} onDone={(m) => { setAdding(false); setMsg(m); }} />
        ) : (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => { setAdding(true); setMsg(null); }}>
            <Plus className="size-4" aria-hidden />إضافة رد جاهز
          </Button>
        )}
      </div>
    </details>
  );
}
