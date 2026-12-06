import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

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
  tone?: "default" | "primary" | "success" | "warning";
  href?: string;
}) {
  const toneClass = {
    default: "text-muted-foreground",
    primary: "text-primary",
    success: "text-emerald-500",
    warning: "text-amber-500",
  }[tone];
  const inner = (
    <Card className={cn("p-4 h-full transition-colors", href && "hover:border-primary/50 cursor-pointer")}>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{label}</span>
        {icon ? (
          <span className={cn("flex size-7 items-center justify-center rounded-lg bg-muted/60", toneClass)}>{icon}</span>
        ) : null}
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums">{value}</div>
      {hint ? <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div> : null}
    </Card>
  );
  return href ? <Link href={href} className="block">{inner}</Link> : inner;
}
