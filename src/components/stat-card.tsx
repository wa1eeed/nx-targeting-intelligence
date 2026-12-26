import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Tone = "default" | "primary" | "success" | "warning";

const tones: Record<Tone, { chip: string; num: string; glow: string }> = {
  default: { chip: "bg-muted text-foreground/70", num: "text-foreground", glow: "" },
  primary: { chip: "grad-bg text-white shadow-sm", num: "grad-text", glow: "var(--glow-a)" },
  success: { chip: "bg-emerald-500/15 text-emerald-500", num: "text-foreground", glow: "hsl(152 60% 45% / 0.12)" },
  warning: { chip: "bg-amber-500/15 text-amber-500", num: "text-foreground", glow: "hsl(38 92% 50% / 0.12)" },
};

export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "default",
  href,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  hint?: string;
  tone?: Tone;
  href?: string;
}) {
  const t = tones[tone];
  const inner = (
    <div
      className={cn(
        "group relative h-full overflow-hidden rounded-2xl border border-border/70 bg-card p-4 card-elev",
        href && "card-hover cursor-pointer hover:border-primary/40 press",
      )}
    >
      {t.glow ? (
        <div
          className="pointer-events-none absolute -left-8 -top-10 size-28 rounded-full blur-2xl transition-opacity group-hover:opacity-100 opacity-70"
          style={{ background: t.glow }}
        />
      ) : null}
      <div className="relative flex items-start justify-between gap-2">
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
        {icon ? (
          <span className={cn("flex size-9 items-center justify-center rounded-xl", t.chip)}>{icon}</span>
        ) : null}
      </div>
      <div className={cn("relative mt-3 break-words text-2xl font-extrabold tabular-nums tracking-tight sm:text-3xl", t.num)}>{value}</div>
      {hint ? <div className="relative mt-1 text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {inner}
    </Link>
  ) : (
    inner
  );
}
