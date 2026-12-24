import Link from "next/link";
import { BookOpenText, ArrowLeft } from "lucide-react";
import { METRIC_DICTIONARY } from "@/lib/metrics";

/** Wave 4 metric dictionary in the UI: every headline number defined once,
 *  with its scope/denominator and a link that reproduces it. */
export function MetricDictionary({ keys }: { keys?: string[] }) {
  const rows = keys ? METRIC_DICTIONARY.filter((m) => keys.includes(m.key)) : METRIC_DICTIONARY;
  return (
    <details className="group rounded-2xl border border-border/70 bg-card card-elev">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <BookOpenText className="size-4 text-primary" />
        قاموس المقاييس — وش يعني كل رقم؟
        <span className="text-xs font-normal text-muted-foreground">كل تعريف برابط يعيد إنتاج رقمه</span>
      </summary>
      <div className="grid gap-2 border-t border-border/60 p-4 sm:grid-cols-2">
        {rows.map((m) => (
          <Link
            key={m.key}
            href={m.href}
            className="group/item rounded-xl border border-border/60 bg-muted/20 p-3 transition-colors hover:border-primary/40 hover:bg-accent/40"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold">{m.label}</span>
              <ArrowLeft className="size-3.5 shrink-0 text-muted-foreground/50 group-hover/item:text-primary" />
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{m.definition}</span>
            <span className="mt-1.5 inline-block rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              النطاق: {m.scope}
            </span>
          </Link>
        ))}
      </div>
    </details>
  );
}
