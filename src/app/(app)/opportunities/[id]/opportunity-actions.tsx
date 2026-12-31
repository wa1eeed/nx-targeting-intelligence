"use client";
import { useState, useTransition } from "react";
import { Pencil, Trash2, Plus, MessageCircle, Check, CalendarClock, Snowflake, Archive, XCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  saveOpportunityAction,
  deleteOpportunityAction,
  addOpportunityTaskAction,
  addOpportunityNoteAction,
  logWhatsappContactAction,
  scheduleFollowupAction,
  moveOpportunityStatusAction,
  recordDealAction,
  recordLossAction,
} from "@/lib/actions/opportunities";
import { LOSS_REASONS } from "@/lib/labels";
import { OPPORTUNITY_STATUSES, OPPORTUNITY_STATUS_LABEL } from "@/lib/metrics";
import { OutcomeDialog } from "@/components/outcome-dialog";

const STATUS_FLOW = OPPORTUNITY_STATUSES.map((value) => ({ value, label: OPPORTUNITY_STATUS_LABEL[value] }));

/** One-click status change along the pipeline — faster than opening the edit dialog. */
export function QuickStatus({ opportunityId, current }: { opportunityId: string; current: string }) {
  const [pending, start] = useTransition();
  const [optimistic, setOptimistic] = useState(current);
  const [outcome, setOutcome] = useState<"Won" | "Lost" | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label="تغيير حالة الفرصة">
      {outcome ? (
        <OutcomeDialog opportunityId={opportunityId} toStatus={outcome} open onClose={() => setOutcome(null)} onDone={() => setOptimistic(outcome)} />
      ) : null}
      {STATUS_FLOW.map((s) => {
        const active = optimistic === s.value;
        const won = s.value === "Won";
        const lost = s.value === "Lost";
        return (
          <button
            key={s.value}
            type="button"
            disabled={pending || active}
            aria-pressed={active}
            onClick={() => {
              // Won/Lost always capture value/reason first (Wave 4).
              if (s.value === "Won" || s.value === "Lost") { setOutcome(s.value); return; }
              const prev = optimistic;
              setOptimistic(s.value);
              start(async () => {
                const r = await moveOpportunityStatusAction(opportunityId, s.value);
                if (!r.ok) setOptimistic(prev);
              });
            }}
            className={
              "inline-flex min-h-11 items-center rounded-full px-3.5 text-[13px] font-bold transition-colors disabled:opacity-100 " +
              (active
                ? won
                  ? "bg-emerald-600 text-white"
                  : lost
                    ? "bg-destructive text-white"
                    : "bg-primary text-white"
                : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary disabled:cursor-default")
            }
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

export function RecordDeal({ opportunityId, defaultProduct }: { opportunityId: string; defaultProduct?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"><Check className="size-4" />تسجيل صفقة</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>تسجيل صفقة رابحة</DialogTitle>
          <DialogDescription>القيمة تدخل في حسابات الدخل، والفرصة تصير «رابحة».</DialogDescription>
        </DialogHeader>
        <form action={async (fd) => { await recordDealAction(fd); setOpen(false); }} className="space-y-3">
          <input type="hidden" name="id" value={opportunityId} />
          <Field label="المنتج / الخدمة"><Input name="product" defaultValue={defaultProduct ?? ""} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="قيمة الصفقة (ر.س) — إلزامية"><Input name="valueSar" type="number" inputMode="decimal" min={0.01} step="0.01" placeholder="0.00" dir="ltr" required /></Field>
            <Field label="نوع العقد">
              <Select name="contractType" defaultValue="one_time">
                <option value="one_time">مرة واحدة</option>
                <option value="monthly">اشتراك شهري</option>
                <option value="yearly">اشتراك سنوي</option>
              </Select>
            </Field>
          </div>
          <Field label="تاريخ الإغلاق"><Input name="closedAt" type="date" dir="ltr" /></Field>
          <div className="flex justify-start gap-2 pt-1">
            <Button type="submit" className="grad-bg text-white"><Check className="size-4" />تسجيل الصفقة</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RecordLoss({ opportunityId }: { opportunityId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10"><XCircle className="size-4" />تسجيل خسارة</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>تحويل الفرصة إلى «خاسرة»</DialogTitle>
          <DialogDescription>اكتب سبب الخسارة عشان نعرف بعدين ليش نخسر.</DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-destructive">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <span><span className="font-semibold">ما سيحدث: </span>تتحوّل حالة الفرصة إلى «خاسرة» وتتوقف أي متابعة تلقائية. يمكنك إعادة فتحها لاحقاً من سلّم الحالة.</span>
        </div>
        <form action={async (fd) => { await recordLossAction(fd); setOpen(false); }} className="space-y-3">
          <input type="hidden" name="id" value={opportunityId} />
          <Field label="سبب الخسارة">
            <Select name="reason" defaultValue={LOSS_REASONS[0]}>
              {LOSS_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          </Field>
          <Field label="ملاحظة (اختياري)"><Input name="note" placeholder="تفصيل إضافي عن سبب الخسارة" /></Field>
          <div className="flex justify-start gap-2 pt-1">
            <Button type="submit" variant="destructive"><XCircle className="size-4" />تسجيل الخسارة</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FollowupActions({ opportunityId }: { opportunityId: string }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<"Won" | "Lost" | null>(null);
  const act = (fn: () => Promise<unknown>, tag: string) =>
    start(async () => {
      await fn();
      setDone(tag);
    });
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          act(async () => {
            const fd = new FormData();
            fd.set("id", opportunityId);
            fd.set("days", "3");
            await scheduleFollowupAction(fd);
          }, "جُدولت المتابعة")
        }
      >
        <CalendarClock className="size-4" />جدوِل متابعة (3 أيام)
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => moveOpportunityStatusAction(opportunityId, "OnHold"), "عُلّقت")}>
        <Snowflake className="size-4" />تبريد
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => setOutcome("Lost")}>
        <Archive className="size-4" />إغلاق كخاسرة
      </Button>
      {outcome ? (
        <OutcomeDialog opportunityId={opportunityId} toStatus={outcome} open onClose={() => setOutcome(null)} onDone={() => setDone("سُجّلت الخسارة")} />
      ) : null}
      {done ? <span className="text-xs text-emerald-700 dark:text-emerald-300">{done}</span> : null}
    </div>
  );
}

export function LogWhatsappContact({ opportunityId }: { opportunityId: string }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending || done}
      onClick={() =>
        start(async () => {
          const fd = new FormData();
          fd.set("id", opportunityId);
          await logWhatsappContactAction(fd);
          setDone(true);
        })
      }
    >
      {done ? <Check className="size-4 text-emerald-500" /> : <MessageCircle className="size-4" />}
      {done ? "سُجّل التواصل" : "سجّل: تم التواصل واتساب"}
    </Button>
  );
}

function dateVal(d: any) {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export function EditOpportunity({ opp, campaigns, offerings = [] }: { opp: any; campaigns: { id: string; name: string }[]; offerings?: string[] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline"><Pencil className="size-4" />تعديل</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>تعديل الفرصة</DialogTitle>
          <DialogDescription>عدل الحالة والأولوية والتقييم والقيمة والخطوة الجاية.</DialogDescription>
        </DialogHeader>
        <form
          action={async (fd) => {
            const r = await saveOpportunityAction(fd);
            if (r && !r.ok) setError(r.error ?? "تعذّر الحفظ");
            else { setError(null); setOpen(false); }
          }}
          className="grid grid-cols-2 gap-3"
        >
          <input type="hidden" name="id" value={opp.id} />
          <div className="col-span-2">
            <Field label="الاحتياج"><Input name="need" defaultValue={opp.need} required /></Field>
          </div>
          <Field label="الحالة">
            <Select name="status" defaultValue={opp.status}>
              {OPPORTUNITY_STATUSES.map((v) => <option key={v} value={v}>{OPPORTUNITY_STATUS_LABEL[v]}</option>)}
            </Select>
          </Field>
          <Field label="الأولوية">
            <Select name="priority" defaultValue={opp.priority}>
              <option value="Low">منخفضة</option>
              <option value="Medium">متوسطة</option>
              <option value="High">عالية</option>
              <option value="Urgent">عاجلة</option>
            </Select>
          </Field>
          <Field label="درجة التأهيل (0-100)"><Input name="qualificationScore" type="number" min={0} max={100} defaultValue={opp.qualificationScore} /></Field>
          <Field label="الثقة (0-100)"><Input name="confidence" type="number" min={0} max={100} defaultValue={opp.confidence} /></Field>
          <Field label="القيمة التقديرية"><Input name="estimatedValue" type="number" defaultValue={opp.estimatedValue ?? ""} dir="ltr" /></Field>
          <Field label="العملة"><Input name="currency" defaultValue={opp.currency ?? "SAR"} dir="ltr" /></Field>
          <Field label="المنتج/الخدمة" hint="اختر من خدماتنا ومنتجاتنا أو اكتب بنفسك.">
            <Input name="product" defaultValue={opp.product ?? ""} list="nx-offerings" />
            <datalist id="nx-offerings">
              {offerings.map((o) => <option key={o} value={o} />)}
            </datalist>
          </Field>
          <Field label="موعد المتابعة"><Input name="followupAt" type="date" defaultValue={dateVal(opp.followupAt)} dir="ltr" /></Field>
          <Field label="قيمة الصفقة (ر.س)" hint="لازمة إذا صارت «رابحة».">
            <Input name="dealValueSar" type="number" inputMode="decimal" min={0.01} step="0.01" dir="ltr" defaultValue={opp.dealValue ? opp.dealValue / 100 : ""} />
          </Field>
          <Field label="سبب الخسارة" hint="لازم إذا صارت «خاسرة».">
            <Select name="lossReason" defaultValue={(opp.outcomeReason ?? "").split(" — ")[0] || ""}>
              <option value="">— اختر السبب —</option>
              {LOSS_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          </Field>
          <div className="col-span-2">
            <Field label="الإجراء التالي"><Input name="nextAction" defaultValue={opp.nextAction ?? ""} /></Field>
          </div>
          <div className="col-span-2">
            <Field label="سبب الاستهداف"><Textarea name="targetingReason" defaultValue={opp.targetingReason ?? ""} rows={2} /></Field>
          </div>
          <div className="col-span-2">
            <Field label="استراتيجية التواصل"><Textarea name="outreachStrategy" defaultValue={opp.outreachStrategy ?? ""} rows={2} /></Field>
          </div>
          <Field label="الحملة">
            <Select name="campaignId" defaultValue={opp.campaignId ?? ""}>
              <option value="">بدون حملة</option>
              {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <div className="col-span-2">
            <Field label="ملاحظات"><Textarea name="notes" defaultValue={opp.notes ?? ""} rows={2} /></Field>
          </div>
          {error ? <p role="alert" className="col-span-2 text-sm font-semibold text-destructive">{error}</p> : null}
          <div className="col-span-2 flex gap-2 pt-2">
            <Button type="submit">حفظ</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteOpportunity({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-destructive" aria-label="حذف الفرصة">
          <Trash2 className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>حذف الفرصة</DialogTitle>
          <DialogDescription>تنحذف الفرصة ومهامها وسجلها نهائي. ما تقدر ترجع بعد الحذف.</DialogDescription>
        </DialogHeader>
        <form action={deleteOpportunityAction} className="flex gap-2 justify-start">
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="destructive">نعم، احذف</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddTask({ opportunityId }: { opportunityId: string }) {
  return (
    <form action={addOpportunityTaskAction} className="flex items-center gap-2">
      <input type="hidden" name="opportunityId" value={opportunityId} />
      <input type="hidden" name="type" value="Followup" />
      <Input name="instructions" placeholder="أضف مهمة لهذه الفرصة…" className="flex-1" required />
      <Button type="submit" size="sm"><Plus className="size-4" />مهمة</Button>
    </form>
  );
}

export function AddNote({ opportunityId }: { opportunityId: string }) {
  return (
    <form action={addOpportunityNoteAction} className="flex items-center gap-2">
      <input type="hidden" name="opportunityId" value={opportunityId} />
      <Input name="note" placeholder="أضف ملاحظة للتايم‑لاين…" className="flex-1" required />
      <Button type="submit" size="sm" variant="secondary"><Plus className="size-4" />ملاحظة</Button>
    </form>
  );
}
