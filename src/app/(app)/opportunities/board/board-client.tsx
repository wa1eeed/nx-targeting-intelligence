"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { PriorityBadge, OutreachStateBadge, type OutreachState } from "@/lib/labels";
import { moveOpportunityStatusAction } from "@/lib/actions/opportunities";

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
};

const COLUMNS: { key: string; label: string; accent: string }[] = [
  { key: "New", label: "جديدة", accent: "bg-slate-400" },
  { key: "Qualified", label: "مؤهلة", accent: "bg-primary" },
  { key: "Contacted", label: "تم التواصل", accent: "bg-violet-500" },
  { key: "Replied", label: "ردّ وارد", accent: "bg-emerald-500" },
  { key: "Won", label: "مكسوبة", accent: "bg-emerald-600" },
  { key: "Lost", label: "خاسرة", accent: "bg-rose-500" },
];

export function Board({ initial }: { initial: Record<string, Card[]> }) {
  const [cols, setCols] = useState<Record<string, Card[]>>(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [, start] = useTransition();

  const findCard = (id: string): { card: Card; from: string } | null => {
    for (const k of Object.keys(cols)) {
      const c = cols[k]?.find((x) => x.id === id);
      if (c) return { card: c, from: k };
    }
    return null;
  };

  const drop = (toStatus: string) => {
    setOver(null);
    if (!dragId) return;
    const found = findCard(dragId);
    if (!found || found.from === toStatus) { setDragId(null); return; }
    // Optimistic move.
    setCols((prev) => {
      const next: Record<string, Card[]> = {};
      for (const k of Object.keys(prev)) next[k] = prev[k].filter((x) => x.id !== dragId);
      next[toStatus] = [found.card, ...(next[toStatus] ?? [])];
      return next;
    });
    const id = dragId;
    setDragId(null);
    start(async () => {
      await moveOpportunityStatusAction(id, toStatus);
    });
  };

  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {COLUMNS.map((col) => {
        const items = cols[col.key] ?? [];
        const value = items.reduce((s, c) => s + (c.estimatedValue ?? 0), 0);
        return (
          <div
            key={col.key}
            onDragOver={(e) => { e.preventDefault(); setOver(col.key); }}
            onDragLeave={() => setOver((o) => (o === col.key ? null : o))}
            onDrop={() => drop(col.key)}
            className={cn(
              "w-64 shrink-0 rounded-xl border bg-muted/30 transition-colors",
              over === col.key ? "border-primary bg-primary/5" : "border-border",
            )}
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-border">
              <div className="flex items-center gap-2 min-w-0">
                <span className={cn("size-2 rounded-full shrink-0", col.accent)} />
                <span className="text-sm font-medium truncate">{col.label}</span>
                <span className="text-xs text-muted-foreground">{items.length}</span>
              </div>
              {value > 0 ? <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">{Math.round(value / 1000)}k</span> : null}
            </div>
            <div className="p-2 space-y-2 min-h-[120px]">
              {items.map((c) => (
                <div
                  key={c.id}
                  draggable
                  onDragStart={() => setDragId(c.id)}
                  onDragEnd={() => { setDragId(null); setOver(null); }}
                  className={cn(
                    "group rounded-lg border border-border bg-card p-2.5 shadow-sm cursor-grab active:cursor-grabbing",
                    dragId === c.id && "opacity-40",
                  )}
                >
                  <div className="flex items-start gap-1.5">
                    <GripVertical className="size-3.5 mt-0.5 text-muted-foreground/50 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/opportunities/${c.id}`} className="text-sm font-medium leading-snug hover:text-primary line-clamp-2">
                        {c.need}
                      </Link>
                      <div className="text-[11px] text-muted-foreground truncate mt-0.5">{c.companyName}</div>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        <PriorityBadge priority={c.priority} />
                        <span className="text-[11px] text-muted-foreground tabular-nums">{c.qualificationScore}٪</span>
                      </div>
                      <div className="mt-1.5"><OutreachStateBadge state={c.outreach} /></div>
                      {c.estimatedValue ? (
                        <div className="text-[11px] text-muted-foreground tabular-nums mt-1">{c.estimatedValue.toLocaleString("en")} {c.currency}</div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
              {!items.length ? <div className="text-center text-[11px] text-muted-foreground/60 py-6">اسحب فرصة هنا</div> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
