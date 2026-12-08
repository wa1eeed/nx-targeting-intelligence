import { Send, MailCheck, Eye, MousePointerClick, AlertTriangle, FileEdit, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";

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

function compact(at: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Riyadh",
  }).format(new Date(at));
}
function full(at: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true, timeZone: "Asia/Riyadh",
  }).format(new Date(at)) + " (KSA)";
}

export function EmailPipeline({
  status,
  events,
  sentAt,
  className,
}: {
  status: string;
  events?: unknown;
  sentAt?: Date | string | null;
  className?: string;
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
      <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-medium", m.cls, className)}>
        <Icon className="size-3.5" />{m.label}
      </span>
    );
  }
  if (["Bounced", "Complained", "Failed"].includes(status)) {
    const label = status === "Bounced" ? "ارتدّت" : status === "Complained" ? "شكوى" : "فشل الإرسال";
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-semibold text-destructive", className)}>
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
    <div className={cn("flex items-start", className)} dir="rtl">
      {STAGES.map((st, i) => {
        const on = i <= reached;
        const t = on ? timeFor(st.event, i === 0) : null;
        const Icon = st.icon;
        return (
          <div key={st.key} className="flex items-start">
            <div className="flex w-[74px] flex-col items-center gap-1 text-center">
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full ring-1 transition-colors",
                  on ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-emerald-500/25" : "bg-muted text-muted-foreground/40 ring-border",
                )}
              >
                <Icon className="size-3.5" />
              </span>
              <span className={cn("text-[11px] font-semibold leading-none", on ? "text-foreground" : "text-muted-foreground/50")}>{st.label}</span>
              <span
                className="text-[10px] leading-tight text-muted-foreground tabular-nums"
                dir="ltr"
                title={t ? full(t) : undefined}
              >
                {t ? compact(t) : "—"}
              </span>
            </div>
            {i < STAGES.length - 1 ? (
              <span className={cn("mt-3.5 h-0.5 w-5 sm:w-8 shrink-0 rounded-full", i < reached ? "bg-emerald-500/40" : "bg-border")} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
