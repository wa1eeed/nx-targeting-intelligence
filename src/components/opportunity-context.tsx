import { Clock, Repeat, Compass, ListChecks, Lightbulb } from "lucide-react";
import { timeAgo, formatDate } from "@/lib/utils";

/**
 * "Why this opportunity exists" context strip: when the company was added to the
 * campaign, which round it came from, where it was discovered (source), and the
 * targeting rationale + evidence. Answers the 360° questions on one glance.
 */
export function OpportunityContext({
  createdAt,
  round,
  source,
  targetingReason,
  evidenceCount = 0,
  compact = false,
}: {
  createdAt: Date | string;
  round?: number | null;
  source?: string | null;
  targetingReason?: string | null;
  evidenceCount?: number;
  compact?: boolean;
}) {
  const items = (
    <>
      <Item icon={<Clock className="size-3.5" />} label="أُضيفت" value={`${timeAgo(createdAt)} · ${formatDate(createdAt)}`} />
      {round ? <Item icon={<Repeat className="size-3.5" />} label="الجولة" value={`الجولة ${round}`} /> : null}
      {source ? <Item icon={<Compass className="size-3.5" />} label="المصدر" value={source} /> : null}
      {evidenceCount ? <Item icon={<ListChecks className="size-3.5" />} label="وش يثبت احتياجهم" value={`${evidenceCount} ${evidenceCount === 1 ? "دليل" : "أدلة"}`} /> : null}
    </>
  );

  if (compact) {
    return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">{items}</div>;
  }

  return (
    <div className="mb-6 rounded-2xl border bg-card p-4 card-elev">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">{items}</div>
      {targetingReason ? (
        <p className="mt-3 flex items-start gap-2 border-t pt-3 text-sm leading-relaxed">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" />
          <span><b className="font-semibold">لماذا اختير هذا العميل: </b>{targetingReason}</span>
        </p>
      ) : null}
    </div>
  );
}

function Item({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-semibold">{value}</span>
    </span>
  );
}
