"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { GripVertical, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { PriorityBadge, OutreachStateBadge, type OutreachState } from "@/lib/labels";
import { moveOpportunityStatusAction } from "@/lib/actions/opportunities";
import { OPPORTUNITY_STATUSES, OPPORTUNITY_STATUS_LABEL } from "@/lib/metrics";
import { OutcomeDialog } from "@/components/outcome-dialog";

type Card = {
  id: string;
  need: string;
  companyName: string;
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
    start(async () => {
      const r = await moveOpportunityStatusAction(id, toStatus);
      if (!r.ok) { setCols(snapshot); setError(r.error ?? "تعذّر النقل — أُعيدت البطاقة لمكانها."); }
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
      {error ? <p role="alert" className="mb-3 rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-sm font-semibold text-destructive">{error}</p> : null}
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
              "w-[82vw] max-w-[18rem] shrink-0 sm:w-[18rem] rounded-2xl border bg-muted/25 transition-all",
              active ? "border-primary/50 bg-primary/[0.06] ring-4 ring-primary/10" : "border-border/70",
            )}
          >
            <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className={cn("h-4 w-1 rounded-full shrink-0", col.accent)} />
                <span className="text-sm font-bold truncate">{col.label}</span>
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-card text-xs font-semibold tabular-nums text-muted-foreground ring-1 ring-border/70">{items.length}</span>
              </div>
              {value > 0 ? <span className="text-xs font-semibold text-muted-foreground tabular-nums shrink-0" title="مجموع القيم التقديرية في هذا العمود (المعروض)">{Math.round(value).toLocaleString("en")} ر.س</span> : null}
            </div>
            <div className={cn("mx-2 mb-2 rounded-xl p-1.5 space-y-2 min-h-[140px] transition-colors", active && "bg-primary/[0.04]")}>
              {items.map((c) => (
                <div
                  key={c.id}
                  draggable
                  onDragStart={() => setDragId(c.id)}
                  onDragEnd={() => { setDragId(null); setOver(null); }}
                  className={cn(
                    "group relative min-h-11 overflow-hidden rounded-xl border border-border/70 bg-card p-3 pe-2.5 card-elev cursor-grab active:cursor-grabbing press focus-within:ring-2 focus-within:ring-primary/40 transition-all hover:shadow-card hover:-translate-y-0.5",
                    dragId === c.id && "opacity-40 rotate-1",
                  )}
                >
                  <span className={cn("absolute inset-y-0 start-0 w-1", col.accent, "opacity-70")} />
                  <Link href={`/opportunities/${c.id}`} draggable={false} aria-label={`فتح الفرصة: ${c.need}`} className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none" />
                  <div className="flex items-start gap-1.5 ps-1.5">
                    <GripVertical className="size-3.5 mt-0.5 text-muted-foreground group-hover:text-muted-foreground shrink-0 transition-colors" />
                    <div className="min-w-0 flex-1">
                      <span className="pointer-events-none block text-sm font-semibold leading-snug group-hover:text-primary line-clamp-2">{c.need}</span>
                      {c.companyId ? (
                        <Link href={`/targeting/${c.companyId}`} draggable={false} className="relative z-10 flex min-h-11 items-center text-xs text-muted-foreground truncate mt-1 hover:text-primary hover:underline">{c.companyName}</Link>
                      ) : (
                        <div className="text-xs text-muted-foreground truncate mt-1">{c.companyName}</div>
                      )}
                      <div className="flex items-center justify-between gap-2 mt-2.5">
                        <PriorityBadge priority={c.priority} />
                        <span className="inline-flex items-center justify-center size-7 rounded-lg bg-primary/8 text-primary text-xs font-extrabold tabular-nums ring-1 ring-primary/15">{c.qualificationScore}</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <OutreachStateBadge state={c.outreach} />
                        {c.estimatedValue ? (
                          <span className="text-xs font-semibold text-muted-foreground tabular-nums shrink-0">{Math.round(c.estimatedValue).toLocaleString("en")} ر.س</span>
                        ) : null}
                      </div>
                      {c.nextAction ? <p className="pointer-events-none mt-2 text-xs leading-relaxed"><span className="font-bold">الخطوة الجاية:</span> {c.nextAction}</p> : null}
                      {c.followupAt ? <p className="pointer-events-none mt-1 text-xs text-muted-foreground">موعد المتابعة: <span className="tabular-nums">{new Date(c.followupAt).toLocaleDateString("ar-SA-u-ca-gregory", { day: "numeric", month: "short" })}</span></p> : null}
                      <span className="pointer-events-none mt-2 flex items-center gap-1 text-xs font-semibold text-primary">فتح الفرصة<ChevronLeft className="size-3.5" /></span>
                      <label className="relative z-10 mt-2 block">
                        <span className="sr-only">نقل «{c.need}» إلى حالة أخرى</span>
                        <select
                          aria-label={`نقل الفرصة إلى حالة أخرى`}
                          className="min-h-11 w-full rounded-lg border border-border bg-card px-2 text-xs font-semibold"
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
              {!items.length ? <div className="flex items-center justify-center rounded-lg border border-dashed border-border/60 text-xs text-muted-foreground py-8">اسحب فرصة هنا</div> : null}
            </div>
          </div>
        );
      })}
    </div>
    </div>
  );
}
