import Link from "next/link";
import { Send, MailOpen, Reply, ArrowUpLeft, Clock, PauseCircle } from "lucide-react";
import { OpportunityStatusBadge } from "@/lib/labels";
import { formatDateTime, cn } from "@/lib/utils";

export type ContactRow = {
  opportunityId: string;
  companyId: string | null;
  companyName: string;
  status: string;
  round: number;
  sent: number;
  opened: number;
  replied: number;
  next: { dueAt: Date | string; seqLabel: string | null; overdue: boolean; paused: boolean } | null;
};

/**
 * Campaign "mission control": one row per company/opportunity — status, round, and the
 * outreach funnel (sent / opened / replied) plus the next scheduled send — so the whole
 * campaign's "who was contacted, who's next, and the result" reads on one screen.
 */
export function CampaignContactsTable({ rows }: { rows: ContactRow[] }) {
  if (!rows.length) {
    return <p className="text-sm text-muted-foreground">لا جهات في هذه الحملة بعد.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr className="border-b text-[11px] font-medium text-muted-foreground">
            <th className="py-2 pe-3 text-start">الشركة</th>
            <th className="px-2 text-center">الحالة</th>
            <th className="px-2 text-center">الجولة</th>
            <th className="px-2 text-center"><span className="inline-flex items-center gap-1"><Send className="size-3" />مُرسل</span></th>
            <th className="px-2 text-center"><span className="inline-flex items-center gap-1"><MailOpen className="size-3" />فُتح</span></th>
            <th className="px-2 text-center"><span className="inline-flex items-center gap-1"><Reply className="size-3" />ردّ</span></th>
            <th className="ps-2 text-start">الإرسال القادم</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.opportunityId} className="group transition-colors hover:bg-accent/40">
              <td className="py-2.5 pe-3">
                <div className="flex items-center gap-1.5">
                  <Link
                    href={r.companyId ? `/targeting/${r.companyId}` : `/opportunities/${r.opportunityId}`}
                    className="truncate font-bold hover:text-primary hover:underline"
                  >
                    {r.companyName}
                  </Link>
                  <Link href={`/opportunities/${r.opportunityId}`} aria-label="الفرصة" className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-primary">
                    <ArrowUpLeft className="size-3.5" />
                  </Link>
                </div>
              </td>
              <td className="px-2 text-center"><OpportunityStatusBadge status={r.status as any} /></td>
              <td className="px-2 text-center text-xs tabular-nums text-muted-foreground">{r.round}</td>
              <td className="px-2 text-center font-semibold tabular-nums">{r.sent}</td>
              <td className={cn("px-2 text-center font-semibold tabular-nums", r.opened ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>{r.opened}</td>
              <td className={cn("px-2 text-center font-semibold tabular-nums", r.replied ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>{r.replied}</td>
              <td className="py-2 ps-2">
                {r.next ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium",
                      r.next.paused
                        ? "bg-muted text-muted-foreground"
                        : r.next.overdue
                          ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                          : "bg-primary/8 text-primary",
                    )}
                  >
                    {r.next.paused ? <PauseCircle className="size-3" /> : <Clock className="size-3" />}
                    {r.next.paused ? (
                      "موقوف"
                    ) : (
                      <>
                        {r.next.seqLabel ? `${r.next.seqLabel} · ` : ""}
                        {r.next.overdue ? "مستحقّ الآن" : formatDateTime(r.next.dueAt)}
                      </>
                    )}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
