"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, ListTodo } from "lucide-react";
import { setReplyIntentAction, linkReplyToNextTaskAction } from "@/lib/actions/growth-complete";
import { moveOpportunityStatusAction } from "@/lib/actions/opportunities";
import { REPLY_INTENT_LABEL } from "@/lib/growth";
import { OPPORTUNITY_STATUS_LABEL } from "@/lib/metrics";
import { Button } from "@/components/ui/button";
import { Select, Input, Field } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<any>, okText: string | ((r: any) => string)) =>
    start(async () => {
      setMsg(null);
      try {
        const r: any = await fn();
        if (r?.ok === false) setMsg({ ok: false, text: r.error ?? "ما تمت العملية — حدّث الصفحة." });
        else {
          setMsg({ ok: true, text: typeof okText === "function" ? okText(r) : okText });
          router.refresh();
        }
      } catch {
        setMsg({ ok: false, text: "تعذّرت العملية — حدّث الصفحة وحاول مرة ثانية." });
      }
    });
  return { pending, msg, run };
}

function Msg({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p role={msg.ok ? "status" : "alert"}
      className={cn("rounded-lg px-3 py-2 text-[13px] font-semibold leading-relaxed",
        msg.ok ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "bg-destructive/10 text-destructive")}>
      {msg.text}
    </p>
  );
}

/** 1) Intent: read it, correct it. Label only — never sends or suppresses. */
export function IntentCorrect({ id, intent, intentSource }: { id: string; intent: string; intentSource?: string | null }) {
  const { pending, msg, run } = useRun();
  const [sel, setSel] = useState(intent);
  return (
    <div className="space-y-2">
      <p className="text-sm leading-relaxed">
        يبدو إنه <b className="text-primary">{REPLY_INTENT_LABEL[intent as keyof typeof REPLY_INTENT_LABEL] ?? intent}</b>
        <span className="text-muted-foreground"> — {intentSource === "owner" ? "صححتها أنت" : "تصنيف تلقائي"}. غلط؟ صحّحه:</span>
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1"><Field label="نية الرد" htmlFor={`intent-${id}`}>
          <Select id={`intent-${id}`} value={sel} onChange={(e) => setSel(e.target.value)} className="min-h-11 w-full">
            {Object.entries(REPLY_INTENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field></div>
        <Button type="button" size="sm" variant="outline" className="min-h-11" disabled={pending || sel === intent}
          onClick={() => run(() => { const f = new FormData(); f.set("id", id); f.set("intent", sel); return setReplyIntentAction(f); },
            "حُفظ تصحيح النية — الرد الجاهز الأنسب صار أول واحد تحت.")}>
          <Check className="size-4" aria-hidden />حفظ
        </Button>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">تغيير النية تصنيف بس — ما يرسل ولا يمنع العميل.</p>
      <Msg msg={msg} />
    </div>
  );
}

/** 3) Next step: link this reply to one owner task with a due time. */
export function NextStep({ id }: { id: string }) {
  const { pending, msg, run } = useRun();
  const [channel, setChannel] = useState("");
  const [due, setDue] = useState("");
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        <Field label="المهمة التالية" htmlFor={`next-ch-${id}`}>
          <Select id={`next-ch-${id}`} value={channel} onChange={(e) => setChannel(e.target.value)} className="min-h-11 w-full">
            <option value="">تلقائي حسب النية</option>
            <option value="call">مهمة اتصال</option>
            <option value="whatsapp">واتساب يدوي بنص جاهز</option>
            <option value="linkedin">مهمة LinkedIn</option>
            <option value="reply_followup">متابعة رد</option>
          </Select>
        </Field>
        <Field label="موعدها (فارغ = اليوم)" htmlFor={`next-due-${id}`}>
          <Input id={`next-due-${id}`} type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="min-h-11 w-full" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" className="min-h-11" disabled={pending}
          onClick={() => run(() => {
            const f = new FormData(); f.set("id", id);
            if (channel) f.set("channel", channel);
            if (due) f.set("dueAt", new Date(due).toISOString());
            return linkReplyToNextTaskAction(f);
          }, (r) => r.created ? "أُنشئت المهمة وربطت بهذا الرد — تلقاها في المتابعة والمواعيد." : "المهمة موجودة أصلاً لهذا الرد — ما كررناها.")}>
          <ListTodo className="size-4" aria-hidden />اربط بمهمة تالية
        </Button>
        <Link href="/followups" className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">مهام اليوم</Link>
      </div>
      <Msg msg={msg} />
    </div>
  );
}

const STAGES = ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote", "OnHold"] as const;

/** Compact stage move on a reply card (CRM funnel): change reflects in the
 *  funnel bar, counters and opportunity page — one status definition. */
export function StageMoveCompact({ opportunityId, status }: { opportunityId: string; status: string }) {
  const { pending, msg, run } = useRun();
  const terminal = status === "Won" || status === "Lost";
  if (terminal) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <label className="sr-only" htmlFor={`card-stage-${opportunityId}`}>انقل مرحلة الفرصة</label>
      <Select id={`card-stage-${opportunityId}`} value={status} disabled={pending}
        onChange={(e) => { const v = e.target.value; if (v !== status) run(() => moveOpportunityStatusAction(opportunityId, v), `نُقلت الفرصة إلى «${OPPORTUNITY_STATUS_LABEL[v] ?? v}».`); }}
        className="min-h-11 w-36">
        {STAGES.map((s) => <option key={s} value={s}>{OPPORTUNITY_STATUS_LABEL[s]}</option>)}
      </Select>
      <Msg msg={msg} />
    </span>
  );
}

/** 4) Opportunity stage. Won/Lost need value/reason capture, so they stay
 *  on the opportunity page — linked, never silently set from here. */
export function StageMove({ opportunityId, status }: { opportunityId: string; status: string }) {
  const { pending, msg, run } = useRun();
  const [sel, setSel] = useState(status);
  const terminal = status === "Won" || status === "Lost";
  return (
    <div className="space-y-2">
      <p className="text-sm leading-relaxed">
        مرحلتها الآن: <b>{OPPORTUNITY_STATUS_LABEL[status] ?? status}</b>
      </p>
      {!terminal ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1"><Field label="انقلها إلى" htmlFor={`stage-${opportunityId}`}>
            <Select id={`stage-${opportunityId}`} value={sel} onChange={(e) => setSel(e.target.value)} className="min-h-11 w-full">
              {STAGES.map((s) => <option key={s} value={s}>{OPPORTUNITY_STATUS_LABEL[s]}</option>)}
            </Select>
          </Field></div>
          <Button type="button" size="sm" variant="outline" className="min-h-11" disabled={pending || sel === status}
            onClick={() => run(() => moveOpportunityStatusAction(opportunityId, sel), "حُدّثت مرحلة الفرصة.")}>
            <Check className="size-4" aria-hidden />حفظ
          </Button>
        </div>
      ) : null}
      <p className="text-xs leading-relaxed text-muted-foreground">
        إغلاقها رابحة أو خاسرة يحتاج قيمة أو سبب — من{" "}
        <Link href={`/opportunities/${opportunityId}`} className="font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded">صفحة الفرصة</Link>.
      </p>
      <Msg msg={msg} />
    </div>
  );
}
