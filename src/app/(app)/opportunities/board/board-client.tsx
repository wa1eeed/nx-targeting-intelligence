"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { GripVertical } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { priorityLabel, type OutreachState } from "@/lib/labels";
import { opportunityDisplayName } from "@/lib/opportunity-display";
import { moveOpportunityStatusAction } from "@/lib/actions/opportunities";
import { moveOpportunityStageAction } from "@/lib/actions/growth-complete";
import { useRouter } from "next/navigation";
import { OPPORTUNITY_STATUSES, OPPORTUNITY_STATUS_LABEL } from "@/lib/metrics";
import { OutcomeDialog } from "@/components/outcome-dialog";

type Card = {
  id: string;
  need: string;
  product?: string | null;
  dealProduct?: string | null;
  companyName: string;
  companyExtra?: string | null;
  companyId: string | null;
  qualificationScore: number;
  priority: string;
  estimatedValue: number | null;
  currency: string;
  outreach: OutreachState;
  nextAction?: string | null;
  followupAt?: string | null;
};

const ACCENTS: Record<string, string> = {
  New: "bg-slate-400", Qualified: "bg-primary", Contacted: "bg-blue-600", Replied: "bg-emerald-500",
  Meeting: "bg-sky-500", Quote: "bg-violet-500", Won: "bg-emerald-600", Lost: "bg-rose-500", OnHold: "bg-amber-500",
};
const COLUMNS = OPPORTUNITY_STATUSES.map((key) => ({ key, label: OPPORTUNITY_STATUS_LABEL[key], accent: ACCENTS[key] }));

export function Board({ initial }: { initial: Record<string, Card[]> }) {
  const [cols, setCols] = useState<Record<string, Card[]>>(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [, start] = useTransition();
  const [outcome, setOutcome] = useState<{ id: string; to: "Won" | "Lost" } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const router = useRouter();

  const findCard = (id: string): { card: Card; from: string } | null => {
    for (const k of Object.keys(cols)) {
      const c = cols[k]?.find((x) => x.id === id);
      if (c) return { card: c, from: k };
    }
    return null;
  };

  const moveCard = (id: string, toStatus: string) => {
    const found = findCard(id);
    if (!found || found.from === toStatus) return;
    // Won/Lost capture value/reason BEFORE the card moves (Wave 4).
    if (toStatus === "Won" || toStatus === "Lost") { setOutcome({ id, to: toStatus }); return; }
    const snapshot = cols;
    setCols((prev) => {
      const next: Record<string, Card[]> = {};
      for (const k of Object.keys(prev)) next[k] = prev[k].filter((x) => x.id !== id);
      next[toStatus] = [found.card, ...(next[toStatus] ?? [])];
      return next;
    });
    setError(null); setNotice(null);
    start(async () => {
      const r = await moveOpportunityStatusAction(id, toStatus);
      if (!r.ok) { setCols(snapshot); setError(r.error ?? "تعذّر النقل — أُعيدت البطاقة لمكانها."); }
      else {
        setNotice(`نُقلت «${opportunityDisplayName(found.card)}» إلى ${OPPORTUNITY_STATUS_LABEL[toStatus as keyof typeof OPPORTUNITY_STATUS_LABEL] ?? toStatus} وسُجل النقل على خطها الزمني.`);
        router.refresh();
      }
    });
  };

  const drop = (toStatus: string) => {
    setOver(null);
    if (!dragId) return;
    const id = dragId;
    setDragId(null);
    moveCard(id, toStatus);
  };

  return (
    <div>
      {notice ? <p role="status" className="mb-3 rounded-[16px] border border-emerald-500/30 bg-emerald-500/[0.06] px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">{notice}</p> : null}
      {error ? <p role="alert" className="mb-3 rounded-[16px] border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-sm font-semibold text-destructive">{error}</p> : null}
      {outcome ? (
        <OutcomeDialog
          opportunityId={outcome.id}
          toStatus={outcome.to}
          open
          onClose={() => setOutcome(null)}
          onDone={() => {
            const found = findCard(outcome.id);
            if (found) {
              setCols((prev) => {
                const next: Record<string, Card[]> = {};
                for (const k of Object.keys(prev)) next[k] = prev[k].filter((x) => x.id !== outcome.id);
                next[outcome.to] = [found.card, ...(next[outcome.to] ?? [])];
                return next;
              });
            }
          }}
        />
      ) : null}
    <div className="flex gap-3.5 overflow-x-auto pb-4 animate-in">
      {COLUMNS.map((col) => {
        const items = cols[col.key] ?? [];
        const value = items.reduce((s, c) => s + (c.estimatedValue ?? 0), 0);
        const active = over === col.key;
        return (
          <div
            key={col.key}
            onDragOver={(e) => { e.preventDefault(); setOver(col.key); }}
            onDragLeave={() => setOver((o) => (o === col.key ? null : o))}
            onDrop={() => drop(col.key)}
            className={cn(
              "w-[82vw] max-w-[18rem] shrink-0 sm:w-[18rem] rounded-[22px] border bg-gradient-to-b from-[#046077]/[0.05] to-transparent shadow-sm transition-all",
              active ? "border-primary/50 bg-primary/[0.06] ring-4 ring-primary/10" : "border-border/70",
            )}
          >
            <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className={cn("h-4 w-1 rounded-full shrink-0", col.accent)} />
                <span className="text-sm font-bold truncate">{col.label}</span>
                <span className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1.5 text-[13px] font-extrabold tabular-nums ${items.length === 0 ? "bg-muted text-muted-foreground/70" : "bg-[#046077] text-white"}`}>{items.length}</span>
              </div>
              {value > 0 ? <span className="text-xs font-semibold text-muted-foreground tabular-nums shrink-0" title="مجموع القيم التقديرية في هذا العمود (المعروض)">{Math.round(value).toLocaleString("en")} ر.س</span> : null}
            </div>
            <div className={cn("mx-2 mb-2 rounded-[22px] p-1.5 space-y-2 min-h-[140px] transition-colors", active && "bg-primary/[0.04]")}>
              {items.map((c) => (
                <div
                  key={c.id}
                  draggable
                  onDragStart={() => setDragId(c.id)}
                  onDragEnd={() => { setDragId(null); setOver(null); }}
                  className={cn(
                    "group relative min-h-11 overflow-hidden rounded-[22px] border border-border/70 bg-card p-3.5 pe-3 shadow-sm card-elev cursor-grab active:cursor-grabbing press focus-within:ring-2 focus-within:ring-primary/40 transition-all hover:shadow-card hover:-translate-y-0.5",
                    dragId === c.id && "opacity-40 rotate-1",
                  )}
                >
                  <span className={cn("absolute inset-y-0 start-0 w-1", col.accent, "opacity-70")} />
                  <Link href={`/opportunities/${c.id}`} draggable={false} aria-label={`فتح الفرصة: ${opportunityDisplayName(c)}`} className="absolute inset-0 z-0 rounded-[22px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50" />
                  <div className="flex items-start gap-1.5 ps-1.5">
                    <GripVertical aria-hidden className="size-4 mt-0.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <span className="pointer-events-none block truncate text-sm font-bold group-hover:text-primary">{opportunityDisplayName(c)}</span>
                      {c.companyId ? (
                        <Link href={`/targeting/${c.companyId}`} draggable={false} className="relative z-10 flex min-h-11 items-center truncate text-[13px] text-muted-foreground hover:text-primary hover:underline">{c.companyName}{c.companyExtra ? ` · ${c.companyExtra}` : ""}</Link>
                      ) : (
                        <div className="flex min-h-11 items-center truncate text-[13px] text-muted-foreground">{c.companyName}</div>
                      )}
                      <p className="pointer-events-none flex flex-wrap items-center gap-x-2 text-[13px] text-muted-foreground">
                        {c.estimatedValue ? (
                          <span className="money font-semibold text-foreground/80">{Math.round(c.estimatedValue).toLocaleString("en")} ر.س</span>
                        ) : (
                          <span className="font-semibold text-amber-800 dark:text-amber-300">بدون قيمة</span>
                        )}
                        {(c.priority === "Urgent" || c.priority === "High") ? (
                          <><span aria-hidden className="text-border">·</span><span className={c.priority === "Urgent" ? "font-semibold text-destructive" : "font-semibold text-amber-800 dark:text-amber-300"}>أولوية {priorityLabel[c.priority]}</span></>
                        ) : null}
                        <span aria-hidden className="text-border">·</span>
                        <span className="tabular-nums">تأهيل {c.qualificationScore}%</span>
                      </p>
                      <p className="pointer-events-none mt-1.5 truncate text-[13px]">
                        <span className="font-bold">الخطوة الجاية:</span>{" "}
                        {c.nextAction || <span className="font-semibold text-amber-800 dark:text-amber-300">ما حددتها</span>}
                      </p>
                      {c.followupAt ? (() => {
                        const due = new Date(c.followupAt);
                        const overdue = due.getTime() < Date.now() && !["Won", "Lost"].includes(col.key);
                        return (
                          <p className={cn("pointer-events-none mt-0.5 text-[13px] font-semibold", overdue ? "text-destructive" : "text-muted-foreground")}>
                            {overdue ? "متابعة متأخرة — كان موعدها " : "موعد المتابعة: "}
                            <span className="tabular-nums">{formatDate(due)}</span>
                          </p>
                        );
                      })() : <p className="pointer-events-none mt-0.5 text-[13px] font-semibold text-amber-800 dark:text-amber-300">ما فيه موعد متابعة</p>}
                      <details className="relative z-10 mt-2" onClick={(e) => e.stopPropagation()}>
                        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-[16px] bg-secondary px-3 text-xs font-bold text-secondary-foreground transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 [&::-webkit-details-marker]:hidden">حدّث الخطوة الجاية والموعد<span aria-hidden className="text-muted-foreground">▾</span></summary>
                        <NextStepForm card={c} status={col.key} />
                      </details>
                      <label className="relative z-10 mt-2 block">
                        <span className="sr-only">نقل «{opportunityDisplayName(c)}» إلى حالة أخرى</span>
                        <select
                          aria-label={`نقل الفرصة إلى حالة أخرى`}
                          className="min-h-11 w-full rounded-[16px] border border-border bg-card px-2 text-xs font-semibold"
                          value={col.key}
                          onChange={(e) => moveCard(c.id, e.target.value)}
                        >
                          {COLUMNS.map((o) => <option key={o.key} value={o.key}>نقل إلى: {o.label}</option>)}
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              ))}
              {!items.length ? <div className="flex items-center justify-center rounded-[16px] border border-dashed border-border/60 text-xs text-muted-foreground py-8">اسحب فرصة هنا</div> : null}
            </div>
          </div>
        );
      })}
    </div>
    </div>
  );
}

function NextStepForm({ card, status }: { card: Card; status: string }) {
  const router = useRouter();
  const [nextAction, setNextAction] = useState(card.nextAction ?? "");
  const [followupAt, setFollowupAt] = useState(card.followupAt ? card.followupAt.slice(0, 10) : "");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="mt-1 space-y-2 rounded-[16px] border border-border/70 bg-muted/20 p-2">
      <label className="block text-xs font-bold">الخطوة الجاية
        <input value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="مثال: مكالمة عرض قصيرة"
          className="mt-1 min-h-11 w-full rounded-[16px] border border-border bg-card px-2 text-sm font-normal" />
      </label>
      <label className="block text-xs font-bold">موعد المتابعة
        <input type="date" value={followupAt} onChange={(e) => setFollowupAt(e.target.value)}
          className="mt-1 min-h-11 w-full rounded-[16px] border border-border bg-card px-2 text-sm font-normal" />
      </label>
      <button type="button" disabled={pending}
        className="inline-flex min-h-11 items-center rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground disabled:opacity-60"
        onClick={() => start(async () => {
          const fd = new FormData();
          fd.set("opportunityId", card.id); fd.set("status", status);
          fd.set("nextAction", nextAction.trim());
          fd.set("followupAt", followupAt ? new Date(`${followupAt}T09:00:00+03:00`).toISOString() : "");
          const r: any = await moveOpportunityStageAction(fd).catch(() => null);
          if (r?.ok === false) setMsg(r.error ?? "ما انحفظ التحديث.");
          else { setMsg("حُفظت الخطوة والموعد."); router.refresh(); }
        })}>
        حفظ الخطوة والموعد
      </button>
      {msg ? <p role="status" className="text-xs font-semibold">{msg}</p> : null}
    </div>
  );
}
