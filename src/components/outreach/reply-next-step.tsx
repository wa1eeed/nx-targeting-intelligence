"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ListTodo, Check } from "lucide-react";
import { setReplyIntentAction, linkReplyToNextTaskAction } from "@/lib/actions/growth-complete";
import { REPLY_INTENT_LABEL } from "@/lib/growth";
import { Button } from "@/components/ui/button";
import { Select, Input, Field } from "@/components/ui/input";

/** Correct the reply intent + link the reply to a next owner task.
 *  Intent is a label only — changing it never sends or suppresses. */
export function ReplyNextStep({ id, intent, intentSource }: {
  id: string; intent: string; intentSource?: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sel, setSel] = useState(intent);
  const [channel, setChannel] = useState("");
  const [due, setDue] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = (fn: () => Promise<any>, okText: string | ((r: any) => string)) => start(async () => {
    setMsg(null);
    try {
      const r: any = await fn();
      if (r?.ok === false) setMsg({ ok: false, text: r.error ?? "ما تمت العملية — حدّث الصفحة." });
      else { setMsg({ ok: true, text: typeof okText === "function" ? okText(r) : okText }); router.refresh(); }
    } catch { setMsg({ ok: false, text: "تعذّرت العملية — حدّث الصفحة وحاول مرة ثانية." }); }
  });

  return (
    <div className="mt-3 rounded-xl border border-border/70 p-3 space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <Field label={`نية الرد${intentSource === "owner" ? " (صححتها أنت)" : " (تصنيف تلقائي — صحّحه إن غلط)"}`} htmlFor={`intent-${id}`}>
          <Select id={`intent-${id}`} value={sel} onChange={(e) => setSel(e.target.value)} className="min-h-11 w-52">
            {Object.entries(REPLY_INTENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Button type="button" size="sm" variant="outline" className="min-h-11" disabled={pending || sel === intent}
          onClick={() => run(() => { const f = new FormData(); f.set("id", id); f.set("intent", sel); return setReplyIntentAction(f); },
            "حُفظ تصحيح النية — الردود الجاهزة الأنسب بتتقدم تحت هذا الرد.")}>
          <Check className="size-4" aria-hidden />حفظ النية
        </Button>
        <span className="text-xs text-muted-foreground">تغيير النية تصنيف بس — ما يرسل ولا يمنع العميل.</span>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="المهمة التالية" htmlFor={`next-ch-${id}`}>
          <Select id={`next-ch-${id}`} value={channel} onChange={(e) => setChannel(e.target.value)} className="min-h-11 w-52">
            <option value="">تلقائي حسب النية (اجتماع = مكالمة)</option>
            <option value="call">مهمة اتصال</option>
            <option value="whatsapp">واتساب يدوي بنص جاهز</option>
            <option value="linkedin">مهمة LinkedIn</option>
            <option value="reply_followup">متابعة رد</option>
          </Select>
        </Field>
        <Field label="موعدها (فارغ = اليوم)" htmlFor={`next-due-${id}`}>
          <Input id={`next-due-${id}`} type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="min-h-11" />
        </Field>
        <Button type="button" size="sm" className="min-h-11" disabled={pending}
          onClick={() => run(() => {
            const f = new FormData(); f.set("id", id);
            if (channel) f.set("channel", channel);
            if (due) f.set("dueAt", new Date(due).toISOString());
            return linkReplyToNextTaskAction(f);
          }, (r) => r.created ? "أُنشئت المهمة التالية وربطت بهذا الرد وفرصته — تلقاها في المتابعة والمواعيد." : "المهمة موجودة أصلاً لهذا الرد — ما كررناها.")}>
          <ListTodo className="size-4" aria-hidden />اربط بمهمة تالية
        </Button>
        <Link href="/followups" className="inline-flex min-h-11 items-center text-sm font-bold text-primary hover:underline">مهام اليوم</Link>
      </div>
      {msg ? <p role={msg.ok ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-[13px] font-semibold ${msg.ok ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p> : null}
    </div>
  );
}
