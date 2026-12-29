"use client";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** Wave 7: shared per-route loading/error states. Every (app) segment has
 *  its own loading.tsx/error.tsx re-exporting these, so a slow or failing
 *  page never blanks the whole shell or shows a raw framework error. */
export function RouteLoading({ label = "جارٍ التحميل…" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function RouteError({ reset, label = "هذه الصفحة" }: { reset: () => void; label?: string }) {
  return (
    <div role="alert" className="mx-auto max-w-md rounded-xl border border-destructive/30 bg-card p-6 text-center shadow-xs">
      <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive"><AlertTriangle className="size-6" /></span>
      <h2 className="text-base font-extrabold">تعذّر تحميل {label}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        صار خطأ أثناء جلب البيانات. بياناتك محفوظة — حاول مرة ثانية، وإن تكرر الخطأ راجِع لوحة الصحة في الإعدادات.
      </p>
      <Button type="button" onClick={reset} className="mt-4 min-h-11">
        <RotateCcw className="size-4" />إعادة المحاولة
      </Button>
    </div>
  );
}
