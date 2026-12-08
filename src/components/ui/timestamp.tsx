import { formatDateTime, formatDateTimeFull, timeAgo } from "@/lib/utils";

/**
 * A timestamp that reads cleanly at a glance and reveals the exact, detailed
 * time on hover (weekday + seconds, Saudi time). Server-safe (no hooks) — the
 * native title tooltip shows the full value.
 *
 *  mode "relative" → "3 days ago" (default)   · mode "datetime" → "08 Dec 2026, 04:07 am"
 */
export function Timestamp({
  value,
  mode = "relative",
  className = "",
}: {
  value: Date | string | null | undefined;
  mode?: "relative" | "datetime";
  className?: string;
}) {
  if (!value) return <span className={className}>—</span>;
  const label = mode === "datetime" ? formatDateTime(value) : timeAgo(value);
  return (
    <time
      dateTime={typeof value === "string" ? value : value.toISOString()}
      title={formatDateTimeFull(value)}
      className={`cursor-help decoration-dotted underline-offset-2 hover:underline ${className}`}
    >
      {label}
    </time>
  );
}
