import { Target, Send, MailOpen, Reply, Repeat } from "lucide-react";
import type { RoundsSummary, RoundStat } from "@/lib/services/briefings";
import { cn } from "@/lib/utils";

const METRICS = [
  { key: "qualified", label: "مؤهلة", icon: Target, color: "text-primary bg-primary/10" },
  { key: "sent", label: "مُرسل", icon: Send, color: "text-sky-700 bg-sky-500/10 dark:text-sky-300" },
  { key: "opened", label: "مفتوح", icon: MailOpen, color: "text-amber-600 bg-amber-500/10 dark:text-amber-300" },
  { key: "replied", label: "ردّ", icon: Reply, color: "text-emerald-600 bg-emerald-500/10 dark:text-emerald-300" },
] as const;

function Funnel({ r }: { r: RoundStat }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
      {METRICS.map((m) => {
        const Icon = m.icon;
        return (
          <div key={m.key} className={cn("rounded-lg px-2 py-1.5 text-center", m.color)}>
            <div className="flex items-center justify-center gap-1">
              <Icon className="size-3" />
              <span className="text-sm font-bold tabular-nums">{(r as unknown as Record<string, number>)[m.key]}</span>
            </div>
            <div className="text-xs font-medium opacity-80">{m.label}</div>
          </div>
        );
      })}
    </div>
  );
}

/** Rounds counter + the current round's funnel (qualified → sent → opened → replied),
 *  with an optional per-round history. Scope the summary to a campaign to make it
 *  campaign-specific. */
export function RoundsBreakdown({ summary, showHistory = true }: { summary: RoundsSummary; showHistory?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-3.5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Repeat className="size-5" /></span>
          <div>
            <div className="text-2xl font-extrabold leading-none tabular-nums">{summary.roundsCount}</div>
            <div className="text-xs text-muted-foreground">جولة مكتملة</div>
          </div>
        </div>
        <div className="flex-1 min-w-0 sm:min-w-[14rem]">
          <div className="mb-1 text-xs font-semibold text-muted-foreground">الجولة الحالية</div>
          <Funnel r={summary.current} />
        </div>
      </div>

      {showHistory && summary.rounds.length ? (
        <div className="mt-3 space-y-2 border-t pt-3">
          <div className="text-xs font-semibold text-muted-foreground">بريك‑داون الجولات السابقة</div>
          {summary.rounds.map((r) => (
            <div key={r.index} className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-xs font-semibold text-muted-foreground">{r.label}</span>
              <div className="flex-1"><Funnel r={r} /></div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
