"use client";
import { useState, useTransition } from "react";
import { PauseOctagon, Play, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { stopOutreachAction, resumeOutreachAction, stopCompanyOutreachAction, resumeCompanyOutreachAction } from "@/lib/actions/opportunities";
import { formatDateTime } from "@/lib/utils";
import { ReplyStoppedSticker } from "@/components/outreach/reply-stopped-sticker";

type Scope = "opportunity" | "company";
const REASONS: { v: string; label: string }[] = [
  { v: "replied", label: "ردّت" },
  { v: "requested_stop", label: "طلبت التوقف" },
  { v: "phone_followup", label: "تواصل هاتفي جارٍ" },
  { v: "other", label: "أخرى" },
];
const REASON_LABEL: Record<string, string> = Object.fromEntries(REASONS.map((r) => [r.v, r.label]));

export type OutreachStop = {
  reason?: string | null;
  at?: Date | string | null;
  by?: string | null;
  scope: Scope;
} | null;

function fmt(d?: Date | string | null): string {
  if (!d) return "";
  try {
    return formatDateTime(d);
  } catch {
    return "";
  }
}

/** Stop / resume outreach for an opportunity — identical in every screen. When
 *  stopped it shows the reason/when/who; when active it offers a reason+scope stop. */
export function OutreachControl({
  opportunityId,
  companyId,
  stop,
  compact,
  replyStopped,
}: {
  opportunityId?: string;
  companyId?: string;
  stop?: OutreachStop;
  compact?: boolean;
  /** Customer replied: follow-up already auto-stopped — show the sticker,
   *  never a stop button implying sending is still active. */
  replyStopped?: boolean;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("replied");
  const [scope, setScope] = useState<Scope>("opportunity");
  // Company profile uses company mode (no scope choice); opportunity screens let the
  // user choose "this opportunity" vs "all the company's campaigns".
  const companyMode = !opportunityId && !!companyId;

  const doStop = () =>
    start(async () => {
      if (companyMode) await stopCompanyOutreachAction(companyId!, reason as any);
      else await stopOutreachAction(opportunityId!, reason as any, scope);
      setOpen(false);
    });
  const doResume = (s: Scope) =>
    start(() => (companyMode ? resumeCompanyOutreachAction(companyId!) : resumeOutreachAction(opportunityId!, s)).then(() => {}));

  if (replyStopped && !stop) {
    return <ReplyStoppedSticker />;
  }

  if (stop) {
    const scopeLabel = stop.scope === "company" ? "كل حملات العميل المحتمل" : "هذه الفرصة";
    return (
      <div className={compact ? "inline-flex items-center gap-1.5" : "flex flex-wrap items-center gap-2"}>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/[0.07] px-2.5 py-1 text-xs font-semibold text-destructive">
          <ShieldAlert className="size-3.5" />الإرسال موقوف
          {!compact && stop.reason ? <span className="font-normal text-destructive/80">· {REASON_LABEL[stop.reason] ?? stop.reason}</span> : null}
          {!compact && stop.at ? <span className="font-normal text-destructive/70">· {fmt(stop.at)}</span> : null}
          {!compact && stop.by ? <span className="font-normal text-destructive/70" dir="ltr">· {stop.by}</span> : null}
          {!compact ? <span className="font-normal text-destructive/70">· {scopeLabel}</span> : null}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => doResume(stop.scope)}
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}استئناف الإرسال
        </Button>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant={compact ? "ghost" : "outline"} className="text-destructive hover:text-destructive">
          <PauseOctagon className="size-4" />إيقاف الإرسال
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>إيقاف الإرسال الآلي لهذه الجهة</DialogTitle>
          <DialogDescription>لا تُرسل أي رسالة بعد الإيقاف حتى الاستئناف. يُسجَّل في الخط الزمني وسجل التدقيق.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs text-muted-foreground">السبب</span>
            <Select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => <option key={r.v} value={r.v}>{r.label}</option>)}
            </Select>
          </label>
          {!companyMode ? (
            <div>
              <span className="mb-1.5 block text-xs text-muted-foreground">النطاق</span>
              <div className="grid grid-cols-1 gap-1.5">
                {([
                  { v: "opportunity", label: "هذه الفرصة فقط" },
                  { v: "company", label: "كل حملات العميل المحتمل" },
                ] as const).map((o) => (
                  <label key={o.v} className={"flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm cursor-pointer " + (scope === o.v ? "border-primary/40 bg-primary/5" : "border-border")}>
                    <input type="radio" name="scope" checked={scope === o.v} onChange={() => setScope(o.v)} className="size-4 accent-[hsl(var(--primary))]" />
                    {o.label}
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">سيتوقّف الإرسال لكل فرص هالعميل المحتمل.</p>
          )}
          <div className="flex justify-start gap-2 pt-1">
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={doStop}
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : <PauseOctagon className="size-4" />}إيقاف الإرسال
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
