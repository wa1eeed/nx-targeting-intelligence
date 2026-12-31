"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, ArrowLeft, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { SetupStep } from "@/lib/saas-readiness";

const DISMISS_KEY = "isales-setup-checklist-dismissed";

/** First-run checklist: real-state steps, dismissible, gone when complete. */
export function OnboardingChecklist({ steps }: { steps: SetupStep[] }) {
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    try { setDismissed(localStorage.getItem(DISMISS_KEY) === "1"); } catch { /* show */ }
  }, []);
  const done = steps.filter((s) => s.done).length;
  if (dismissed || done === steps.length) return null;
  const next = steps.find((s) => !s.done);
  return (
    <Card aria-label="إعداد المنصة">
      <CardContent className="pt-5 sm:pt-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[15px] font-extrabold">جهّز منصتك وابدأ أول حملة</div>
            <div className="text-[13px] text-muted-foreground">اكتمل {done} من {steps.length}. كل خطوة توديك لمكانها بالضبط، وكلها من المنصة نفسها.</div>
          </div>
          <div className="flex items-center gap-2">
            {next && (
              <Link href={next.href} className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90">
                التالي: {next.label}<ArrowLeft className="size-3.5" />
              </Link>
            )}
            <button type="button" aria-label="إخفاء قائمة الإعداد"
              onClick={() => { setDismissed(true); try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ } }}
              className="flex size-11 items-center justify-center rounded-[10px] border border-border text-muted-foreground hover:text-foreground">
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="mb-4 flex gap-1.5" aria-hidden>
          {steps.map((s) => <div key={s.key} className={`h-1.5 flex-1 rounded-full ${s.done ? "bg-primary" : "bg-muted"}`} />)}
        </div>
        <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s) => (
            <Link key={s.key} href={s.href} className={`flex min-h-11 items-center gap-2.5 rounded-lg px-2 transition-colors hover:bg-muted ${next?.key === s.key ? "ring-1 ring-primary/40 bg-accent/50" : ""}`}>
              {s.done
                ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                : <Circle className="size-4 shrink-0 text-muted-foreground" />}
              <span className="min-w-0">
                <span className={`text-sm ${s.done ? "text-muted-foreground line-through" : "font-medium"}`}>{s.label}</span>
                {!s.done && <span className="block text-xs text-muted-foreground">{next?.key === s.key ? "ابدأ من هنا: " : ""}{s.hint}</span>}
              </span>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
