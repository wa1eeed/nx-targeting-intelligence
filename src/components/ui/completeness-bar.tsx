import { cn } from "@/lib/utils";

export function CompletenessBar({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const tone =
    v >= 80 ? "bg-emerald-500" : v >= 50 ? "bg-amber-500" : "bg-destructive";
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
        <div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${v}%` }} />
      </div>
      <span className="text-[11px] tabular-nums text-muted-foreground w-8 text-left">{v}%</span>
    </div>
  );
}
