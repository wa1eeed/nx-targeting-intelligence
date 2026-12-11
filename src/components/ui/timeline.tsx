import { Sparkles, ArrowRightLeft, StickyNote, Mail, ListChecks, Clock, Pencil, Circle, MailOpen, MousePointerClick, MailCheck, AlertTriangle, Reply } from "lucide-react";
import { Timestamp } from "@/components/ui/timestamp";

type Activity = {
  id: string;
  type: string;
  summary: string;
  createdAt: Date | string;
  source?: string | null;
};

const META: Record<string, { icon: any; ring: string; dot: string }> = {
  created: { icon: Sparkles, ring: "ring-indigo-500/30", dot: "bg-indigo-500" },
  status_change: { icon: ArrowRightLeft, ring: "ring-sky-500/30", dot: "bg-sky-500" },
  note: { icon: StickyNote, ring: "ring-amber-500/30", dot: "bg-amber-500" },
  email: { icon: Mail, ring: "ring-primary/30", dot: "bg-primary" },
  task: { icon: ListChecks, ring: "ring-violet-500/30", dot: "bg-violet-500" },
  followup: { icon: Clock, ring: "ring-emerald-500/30", dot: "bg-emerald-500" },
  update: { icon: Pencil, ring: "ring-muted-foreground/30", dot: "bg-muted-foreground" },
  // Email engagement milestones (from delivery events) and inbound replies.
  inbound: { icon: Reply, ring: "ring-emerald-500/30", dot: "bg-emerald-500" },
  delivered: { icon: MailCheck, ring: "ring-sky-500/30", dot: "bg-sky-500" },
  opened: { icon: MailOpen, ring: "ring-emerald-500/30", dot: "bg-emerald-500" },
  clicked: { icon: MousePointerClick, ring: "ring-primary/30", dot: "bg-primary" },
  bounced: { icon: AlertTriangle, ring: "ring-amber-500/30", dot: "bg-amber-500" },
  complained: { icon: AlertTriangle, ring: "ring-destructive/30", dot: "bg-destructive" },
};

/**
 * Carefully designed vertical timeline — a soft gradient spine with node dots,
 * scrollable for long histories. Feeds on Activity rows (status changes, notes,
 * emails, tasks, journey actions). Each node's time reveals the exact moment on hover.
 */
export function Timeline({
  items,
  maxHeight = "26rem",
  empty = "لا نشاط بعد.",
}: {
  items: Activity[];
  maxHeight?: string;
  empty?: string;
}) {
  if (!items.length) {
    return <p className="text-sm text-muted-foreground py-2">{empty}</p>;
  }
  return (
    <div className="relative overflow-y-auto pe-1" style={{ maxHeight }}>
      {/* gradient spine */}
      <div className="pointer-events-none absolute top-1 bottom-1 start-[11px] w-px bg-gradient-to-b from-primary/40 via-border to-transparent" />
      <ul className="space-y-4">
        {items.map((a) => {
          const m = META[a.type] ?? { icon: Circle, ring: "ring-border", dot: "bg-muted-foreground" };
          const Icon = m.icon;
          return (
            <li key={a.id} className="relative flex gap-3">
              <span className={`relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-background ring-2 ${m.ring}`}>
                <Icon className="size-3 text-foreground/70" />
              </span>
              <div className="min-w-0 flex-1 pb-0.5">
                <p className="text-sm leading-snug break-words">{a.summary}</p>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                  <Timestamp value={a.createdAt} />
                  {a.source && a.source !== "ui" ? (
                    <span className="rounded-full bg-muted px-1.5 py-px">{a.source === "mcp" ? "Claude" : a.source === "system" ? "آلي" : a.source}</span>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
