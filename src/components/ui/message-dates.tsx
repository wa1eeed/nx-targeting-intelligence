import { messageDateRows, type MessageDatesInput } from "@/lib/message-card-dates";
import { formatDateTime, formatDateTimeFull } from "@/lib/utils";
import { cn } from "@/lib/utils";

/**
 * Labeled lifecycle dates for a message card. The primary date for the
 * message's current state (sent / due / created) leads and is emphasised;
 * every other date is named, so creation can never be mistaken for sending.
 * Exact Riyadh datetime + Arabic relative label on each row.
 */
export function MessageDates({
  email,
  compact = false,
  className,
}: {
  email: MessageDatesInput;
  compact?: boolean;
  className?: string;
}) {
  const rows = messageDateRows(email);
  if (!rows.length) return null;
  return (
    <dl
      aria-label="تواريخ الرسالة"
      className={cn(
        "grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-muted/40 px-3 py-2.5 sm:grid-cols-3",
        compact ? "xl:grid-cols-3" : "lg:grid-cols-5",
        className,
      )}
    >
      {rows.map((r) => (
        <div key={r.key} className="min-w-0">
          <dt className={cn("text-xs leading-tight", r.primary ? "font-bold text-primary" : "font-medium text-muted-foreground")}>
            {r.label}
          </dt>
          <dd className="mt-0.5 min-w-0">
            <time
              dateTime={r.at.toISOString()}
              title={formatDateTimeFull(r.at)}
              className={cn(
                "block truncate text-xs tabular-nums",
                r.primary ? "font-bold text-foreground" : "font-medium text-foreground/80",
              )}
            >
              {formatDateTime(r.at)}
            </time>
            <span className="block text-xs leading-tight text-muted-foreground">{r.relative}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
