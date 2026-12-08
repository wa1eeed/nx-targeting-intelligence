import { Send, MailCheck, Eye, MousePointerClick, AlertTriangle, FileEdit, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Horizontal tracking pipeline for one outbound email:
 * مُرسلة → وصلت → فُتحت → نُقر — lit up to the furthest reached stage.
 * Bounced / Complained / Failed show as a terminal problem state.
 */
const STAGES = [
  { key: "Sent", label: "مُرسلة", icon: Send },
  { key: "Delivered", label: "وصلت", icon: MailCheck },
  { key: "Opened", label: "فُتحت", icon: Eye },
  { key: "Clicked", label: "نُقر", icon: MousePointerClick },
];
const RANK: Record<string, number> = { Sent: 0, Delivered: 1, Opened: 2, Clicked: 3 };

export function EmailPipeline({ status, className }: { status: string; className?: string }) {
  if (status === "Draft" || status === "Approved" || status === "Queued") {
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
  return (
    <div className={cn("flex items-center gap-1", className)} dir="rtl">
      {STAGES.map((st, i) => {
        const on = i <= reached;
        const Icon = st.icon;
        return (
          <div key={st.key} className="flex items-center gap-1">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition-colors",
                on ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground/50",
              )}
            >
              <Icon className="size-3" />
              <span className="hidden sm:inline">{st.label}</span>
            </span>
            {i < STAGES.length - 1 ? (
              <span className={cn("h-px w-3 shrink-0", i < reached ? "bg-emerald-500/40" : "bg-border")} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
