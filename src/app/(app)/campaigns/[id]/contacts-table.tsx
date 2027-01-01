"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Send, MailOpen, Reply, Clock, PauseCircle, MailWarning, Search } from "lucide-react";
import { OpportunityStatusBadge } from "@/lib/labels";
import { formatDateTime, cn } from "@/lib/utils";

export type ContactRow = {
  opportunityId: string;
  opportunityName: string;
  companyId: string | null;
  companyName: string;
  status: string;
  round: number;
  sent: number;
  opened: number;
  replied: number;
  hasEmail: boolean;
  next: { dueAt: Date | string; seqLabel: string | null; overdue: boolean; paused: boolean } | null;
};

/**
 * Campaign "mission control": one row per company/opportunity — status, round, and the
 * outreach funnel (sent / opened / replied) plus the next scheduled send — so the whole
 * campaign's "who was contacted, who's next, and the result" reads on one screen. A table
 * on desktop, a stack of cards on mobile.
 */
const FILTERS = [
  { key: "all", label: "الكل" },
  { key: "replied", label: "ردّوا" },
  { key: "waiting", label: "بانتظار الرد" },
  { key: "noemail", label: "بلا بريد" },
] as const;

export function CampaignContactsTable({ rows }: { rows: ContactRow[] }) {
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    let out = rows;
    if (filter === "replied") out = out.filter((r) => r.replied > 0);
    else if (filter === "waiting") out = out.filter((r) => r.sent > 0 && r.replied === 0);
    else if (filter === "noemail") out = out.filter((r) => !r.hasEmail);
    const term = q.trim();
    if (term) out = out.filter((r) => r.companyName.includes(term) || r.opportunityName.includes(term));
    return out;
  }, [rows, filter, q]);

  if (!rows.length) {
    return <p className="text-sm text-muted-foreground">ما فيه عملاء محتملون في هالحملة للحين.</p>;
  }

  return (
    <div>
      {/* Filters + search */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const on = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={on}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-bold transition-colors",
                on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          );
        })}
        <div className="relative ms-auto">
          <Search className="pointer-events-none absolute inset-y-0 end-2.5 my-auto size-3.5 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث بالاسم…"
            aria-label="بحث بالاسم" className="min-h-11 w-44 rounded-[16px] border bg-background pe-7 ps-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          />
        </div>
      </div>

      {!filtered.length ? (
        <p className="py-4 text-center text-sm text-muted-foreground">ما فيه نتائج لهذا البحث.</p>
      ) : null}

      <div className="max-h-[28rem] overflow-y-auto pe-1">
      {/* Desktop: table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="border-b text-xs font-medium text-muted-foreground">
              <th className="py-2 pe-3 text-start">الفرصة · العميل المحتمل</th>
              <th className="px-2 text-center">الحالة</th>
              <th className="px-2 text-center">الجولة</th>
              <th className="px-2 text-center"><span className="inline-flex items-center gap-1"><Send className="size-3" />مُرسل</span></th>
              <th className="px-2 text-center"><span className="inline-flex items-center gap-1"><MailOpen className="size-3" />فُتح</span></th>
              <th className="px-2 text-center"><span className="inline-flex items-center gap-1"><Reply className="size-3" />ردّ</span></th>
              <th className="ps-2 text-start">الإرسال القادم</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((r) => (
              <tr key={r.opportunityId} className="group transition-colors hover:bg-accent/40">
                <td className="py-2.5 pe-3">
                  <Link href={`/opportunities/${r.opportunityId}`} className="block max-w-56 truncate font-bold hover:text-primary hover:underline">{r.opportunityName}</Link>
                  {r.companyId ? (
                    <Link href={`/targeting/${r.companyId}`} className="block max-w-56 truncate text-[13px] text-muted-foreground hover:text-primary hover:underline">{r.companyName}</Link>
                  ) : (
                    <span className="block max-w-56 truncate text-[13px] text-muted-foreground">{r.companyName}</span>
                  )}
                </td>
                <td className="px-2 text-center"><OpportunityStatusBadge status={r.status as any} /></td>
                <td className="px-2 text-center text-xs tabular-nums text-muted-foreground">{r.round}</td>
                <td className="px-2 text-center font-semibold tabular-nums">{r.sent}</td>
                <td className={cn("px-2 text-center font-semibold tabular-nums", r.opened ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground")}>{r.opened}</td>
                <td className={cn("px-2 text-center font-semibold tabular-nums", r.replied ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground")}>{r.replied}</td>
                <td className="py-2 ps-2"><NextSend next={r.next} hasEmail={r.hasEmail} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: cards */}
      <div className="space-y-2.5 md:hidden">
        {filtered.map((r) => (
          <div key={r.opportunityId} className="rounded-[22px] border bg-card/60 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={`/opportunities/${r.opportunityId}`} className="block truncate font-bold hover:text-primary hover:underline">{r.opportunityName}</Link>
                {r.companyId ? (
                  <Link href={`/targeting/${r.companyId}`} className="block truncate text-[13px] text-muted-foreground hover:text-primary hover:underline">{r.companyName}</Link>
                ) : (
                  <span className="block truncate text-[13px] text-muted-foreground">{r.companyName}</span>
                )}
              </div>
              <OpportunityStatusBadge status={r.status as any} />
            </div>
            <div className="mt-1 text-xs text-muted-foreground">الجولة {r.round}</div>
            <div className="mt-2.5 grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 text-center">
              <Metric icon={<Send className="size-3.5" />} label="مُرسل" value={r.sent} />
              <Metric icon={<MailOpen className="size-3.5" />} label="فُتح" value={r.opened} tone={r.opened ? "amber" : undefined} />
              <Metric icon={<Reply className="size-3.5" />} label="ردّ" value={r.replied} tone={r.replied ? "emerald" : undefined} />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t pt-2.5">
              <span className="text-xs text-muted-foreground">الإرسال القادم</span>
              <NextSend next={r.next} hasEmail={r.hasEmail} />
            </div>
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}

function Metric({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone?: "amber" | "emerald" }) {
  return (
    <div className="rounded-lg bg-muted/50 py-1.5">
      <div className={cn("flex items-center justify-center gap-1 text-sm font-bold tabular-nums", tone === "amber" ? "text-amber-800 dark:text-amber-300" : tone === "emerald" ? "text-emerald-700 dark:text-emerald-300" : "")}>
        <span className="text-muted-foreground">{icon}</span>{value}
      </div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function NextSend({ next, hasEmail }: { next: ContactRow["next"]; hasEmail: boolean }) {
  if (!next && !hasEmail) {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/12 px-2 py-1 text-xs font-medium text-amber-800 dark:text-amber-300" title="ما عندنا بريد لهالعميل المحتمل، فما نقدر نرسل له">
        <MailWarning className="size-3" />بلا بريد
      </span>
    );
  }
  if (!next) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium",
        next.paused ? "bg-muted text-muted-foreground" : next.overdue ? "bg-amber-500/12 text-amber-800 dark:text-amber-300" : "bg-primary/8 text-primary",
      )}
    >
      {next.paused ? <PauseCircle className="size-3" /> : <Clock className="size-3" />}
      {next.paused ? "واقفة لين تشغل الحملة" : <>{next.seqLabel ? `${next.seqLabel} · ` : ""}{next.overdue ? "مستحقّ الآن" : formatDateTime(next.dueAt)}</>}
    </span>
  );
}
