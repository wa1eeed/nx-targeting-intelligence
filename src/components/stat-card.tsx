import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Tone = "default" | "primary" | "success" | "warning";

const toneValue: Record<Tone, string> = {
  default: "text-foreground",
  primary: "text-primary",
  success: "text-foreground",
  warning: "text-foreground",
};

/** KPI card (design system v3): label first, one big tabular number, one
 *  hint line. Same rhythm in every grid; no glows or gradient chips. */
export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "default",
  href,
  className,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  hint?: string;
  tone?: Tone;
  href?: string;
  className?: string;
}) {
  const inner = (
    <div className={cn(
      "h-full rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5",
      href && "card-hover press",
      className,
    )}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium leading-snug text-muted-foreground">{label}</span>
        {icon ? <span className="shrink-0 text-muted-foreground/70 [&_svg]:size-[18px]">{icon}</span> : null}
      </div>
      <div className={cn("num mt-2 text-[26px] font-extrabold leading-tight", toneValue[tone])}>{value}</div>
      {hint ? <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{hint}</div> : null}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{inner}</Link> : inner;
}
