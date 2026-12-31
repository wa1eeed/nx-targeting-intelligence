import { Send, MailCheck, Eye, MousePointerClick, AlertTriangle, FileEdit, CheckCheck } from "lucide-react";
import { cn, formatDateTime, formatDateTimeFull } from "@/lib/utils";

/**
 * Tracking tracker for one outbound email: four stages
 * مُرسلة → وصلت → فُتحت → نُقر, each a node with its event time shown directly
 * below it (from deliveryEvents). Stages up to the furthest reached are lit.
 */
type DeliveryEvent = { type: string; at?: string };

const STAGES = [
  { key: "Sent", label: "مُرسلة", icon: Send, event: "email.sent" },
  { key: "Delivered", label: "وصلت", icon: MailCheck, event: "email.delivered" },
  { key: "Opened", label: "فُتحت", icon: Eye, event: "email.opened" },
  { key: "Clicked", label: "نُقر", icon: MousePointerClick, event: "email.clicked" },
];
const RANK: Record<string, number> = { Sent: 0, Delivered: 1, Opened: 2, Clicked: 3 };

const compact = (at: string | Date) => formatDateTime(at);
const full = (at: string | Date) => formatDateTimeFull(at);

export function EmailPipeline({
  status,
  events,
  sentAt,
  className,
  replyStopped,
}: {
  status: string;
  events?: unknown;
  sentAt?: Date | string | null;
  className?: string;
  /** Customer replied and follow-up auto-stopped: unreached stages are
   *  cancelled («لن تُرسل — رد العميل»), never pending. */
  replyStopped?: boolean;
}) {
  if (["Draft", "Approved", "Queued"].includes(status)) {
    const map: Record<string, { label: string; icon: any; cls: string }> = {
      Draft: { label: "مسودة", icon: FileEdit, cls: "text-muted-foreground" },
      Approved: { label: "معتمدة — بانتظار الإرسال", icon: CheckCheck, cls: "text-primary" },
      Queued: { label: "في الطابور", icon: Send, cls: "text-primary" },
    };
    const m = map[status];
    const Icon = m.icon;
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", m.cls, className)}>
        <Icon className="size-3.5" />{m.label}
      </span>
    );
  }
  if (["Bounced", "Complained", "Failed"].includes(status)) {
    const label = status === "Bounced" ? "ارتدّت" : status === "Complained" ? "شكوى" : "فشل الإرسال";
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold text-destructive", className)}>
        <AlertTriangle className="size-3.5" />{label}
      </span>
    );
  }

  const reached = RANK[status] ?? 0;
  const evList: DeliveryEvent[] = Array.isArray(events) ? (events as DeliveryEvent[]) : [];
  const timeFor = (eventType: string, isSent: boolean): string | Date | null => {
    const ev = [...evList].reverse().find((e) => e.type === eventType && e.at);
    if (ev?.at) return ev.at;
    if (isSent && sentAt) return sentAt;
    return null;
  };

  return (
    <div className={className}>
    <div className="grid grid-cols-4 items-start gap-1" dir="rtl">
      {STAGES.map((st, i) => {
        const on = i <= reached;
        const t = on ? timeFor(st.event, i === 0) : null;
        const Icon = st.icon;
        return (
          <div key={st.key} className="relative min-w-0">
            <div className="flex flex-1 min-w-0 flex-col items-center gap-1 text-center">
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full ring-1 transition-colors",
                  on ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/25" : "bg-muted text-muted-foreground ring-border",
                )}
              >
                <Icon className="size-3.5" />
              </span>
              <span className={cn("text-xs font-semibold leading-none", on ? "text-foreground" : "text-muted-foreground", !on && replyStopped && "line-through decoration-destructive/60 decoration-2")}>{st.label}{(() => { const n = evList.filter((e) => e.type === st.event).length; return n > 1 ? ` ×${n}` : ""; })()}</span>
              <span
                className="text-xs leading-tight text-muted-foreground tabular-nums"
                dir="ltr"
                title={t ? full(t) : undefined}
              >
                {t ? compact(t) : "—"}
              </span>
            </div>
            {i < STAGES.length - 1 ? (
              <span aria-hidden className={cn("absolute top-3.5 -left-1 h-0.5 w-2 rounded-full", i < reached ? "bg-emerald-500/40" : "bg-border")} />
            ) : null}
          </div>
        );
      })}
    </div>
    {replyStopped && reached < STAGES.length - 1 ? (
      <p className="mt-1.5 text-xs font-semibold text-muted-foreground">المراحل المشطوبة لن تُرسل — رد العميل.</p>
    ) : null}
    </div>
  );
}
