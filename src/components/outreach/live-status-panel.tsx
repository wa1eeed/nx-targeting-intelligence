import Link from "next/link";
import { Activity, AlertTriangle, ArrowLeft, CalendarClock, Clock3, HeartPulse } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getLiveStatus } from "@/lib/services/live-status";
import { sendDaysLabel } from "@/lib/services/scheduling";
import { cn } from "@/lib/utils";

const fmt = (d: Date) =>
  Number.isFinite(new Date(d).getTime())
    ? new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        timeZone: "Asia/Riyadh", weekday: "short", day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit", hour12: false,
      }).format(d)
    : "—";

const KIND_LABEL: Record<string, string> = {
  scheduled_step: "خطوة مجدولة",
  approved: "معتمدة",
  retry: "إعادة محاولة",
  scheduled_later: "مجدولة لاحقاً",
};

/** «وش يصير الآن؟» live status panel (Wave 2) — settings / campaign / followups. */
export async function LiveStatusPanel({ campaignId }: { campaignId?: string }) {
  const s = await getLiveStatus(campaignId);
  const dailyCap = campaignId ? s.eff.campaignDailyLimit : s.eff.globalDailyLimit;
  const sentToday = campaignId ? (s.sentTodayCampaign ?? 0) : s.sentTodayGlobal;
  const frozen = !!s.campaign && (s.campaign.sendingPaused || s.campaign.status !== "Active");
  const toneCls =
    s.tone === "ok" ? "border-primary/30 bg-primary/[0.04]"
    : s.tone === "blocked" ? "border-destructive/30 bg-destructive/[0.04]"
    : s.tone === "warn" ? "border-amber-500/40 bg-amber-500/[0.05]"
    : "border-border bg-card";

  return (
    <Card className={cn("mb-5", toneCls)}>
      <CardContent className="pt-5 sm:pt-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Activity className="size-5 text-primary" />
              وش يصير الآن؟
              <span className="text-sm font-semibold text-muted-foreground">— {s.campaign ? s.campaign.name : s.scopeLabel}</span>
            </h2>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed">{s.sentence}</p>
          </div>
          <Badge variant={s.windowOpen ? "success" : "muted"}>
            {s.windowOpen ? "نافذة الإرسال مفتوحة" : "نافذة الإرسال مغلقة"}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-7">
          {[
            { label: "أُرسل اليوم", value: `${sentToday} من ${dailyCap}` },
            { label: "أُرسل آخر ساعة (عام)", value: `${s.sentThisHourGlobal} من ${s.eff.hourlyLimit || "∞"}` },
            { label: frozen ? "متابعات واقفة" : "خطوات مجدولة", value: s.counts.scheduled },
            { label: frozen ? "تنتظر موعدها، واقفة" : "مجدولة لاحقاً", value: s.counts.scheduledLater },
            { label: "محجوز", value: s.counts.held },
            { label: frozen ? "يحتاج قرارك بعد الاستئناف" : "يحتاج قرارك", value: s.counts.needsDecision },
            { label: frozen ? "معتمدة / لسا ما اعتمدتها، واقفة" : "معتمد / مسودة", value: `${s.counts.approved} / ${s.counts.draft}` },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-border/70 bg-background/70 px-3 py-2.5">
              <div className="text-lg font-extrabold tabular-nums leading-tight">{k.value}</div>
              <div className="text-xs text-muted-foreground">{k.label}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-4 text-primary" />
            النافذة {s.eff.windowStart}–{s.eff.windowEnd} ({sendDaysLabel(s.eff.sendDays)})،
            {s.windowOpen ? " تقفل " : " تفتح "}
            <b className="text-foreground">{fmt(s.windowChangeAt)}</b> توقيت الرياض
          </span>
          <span className="inline-flex items-center gap-1.5">
            <HeartPulse className="size-4 text-primary" />
            {s.heartbeatAt
              ? <>آخر نبضة مجدول: <b className="text-foreground">{fmt(new Date(s.heartbeatAt))}</b></>
              : "لا نبضة مجدول مسجلة بعد — تظهر بعد أول تشغيل للمجدول الداخلي"}
          </span>
          {s.next ? (
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="size-4 text-primary" />
              الجاية: <b className="text-foreground">{s.next.company ?? s.next.title}</b> — {fmt(s.next.plannedAt)}
            </span>
          ) : null}
        </div>

        {s.blocker ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/[0.06] px-3.5 py-2.5 text-sm">
            <AlertTriangle className="size-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <span className="font-semibold">{s.blocker.label}</span>
            <Link
              href={s.blocker.fixHref}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90 sm:ms-auto sm:w-auto"
            >
              {s.blocker.fixLabel}
              <ArrowLeft className="size-4" />
            </Link>
            {s.counts.scheduledLaterUnstamped > 0 ? (
              <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
                تنبيه: {s.counts.scheduledLaterUnstamped} رسالة أخيرة في «مجدولة لاحقاً» بلا تاريخ استحقاق مختوم — محسوبة في العدد والرابط، ولا تدخل الترتيب حتى يختم موعدها.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-3.5 py-3 text-sm text-muted-foreground">
            لا إرسال قادم في {s.scopeLabel} الآن — لا معتمدة جاهزة ولا خطوة مجدولة ولا رسالة أخيرة مستحقة بموعد.
            {s.counts.scheduledLater > 0 ? <> «مجدولة لاحقاً» فيها {s.counts.scheduledLater} بمواعيد لاحقة.</> : null}
          </p>
        )}

        {s.nextFive.length ? (
          <div>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold">اللي بيطلع بعد شوي</h3>
              <span className="text-xs text-muted-foreground">أقرب ٥ مواعيد إرسال فعلية في {s.scopeLabel} — «مجدولة لاحقاً» بنفس تعريف صفحة الرسائل ونفس النطاق، فالعدد والرابط يطابقان وجهتهما</span>
            </div>
            <ol className="divide-y divide-border/60 rounded-xl border border-border/70 bg-background/70">
              {s.nextFive.map((it, idx) => (
                <li key={`${it.kind}-${it.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-sm">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary tabular-nums">{idx + 1}</span>
                  <span className="min-w-0 flex-1 basis-[calc(100%-2.5rem)] break-words sm:basis-auto">
                    <span className="font-semibold">{it.company ?? "—"}</span>
                    <span className="text-muted-foreground"> — {it.title}</span>
                    {!campaignId && it.campaignName ? <span className="text-muted-foreground"> · {it.campaignName}</span> : null}
                  </span>
                  <Badge variant="muted">{KIND_LABEL[it.kind]}</Badge>
                  <span className="tabular-nums font-semibold">{fmt(it.plannedAt)}</span>
                  {it.deferReason ? <span className="w-full ps-9 text-xs text-muted-foreground sm:w-auto sm:ps-0">{it.deferReason}</span> : null}
                </li>
              ))}
            </ol>
            <Link href={`/messages?lane=scheduled_later&campaignId=${campaignId ?? "__active__"}`} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              كل «مجدولة لاحقاً» ({s.counts.scheduledLater}) في صفحة الرسائل
              <ArrowLeft className="size-4" />
            </Link>
            {s.counts.scheduledLaterUnstamped > 0 ? (
              <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
                تنبيه: {s.counts.scheduledLaterUnstamped} رسالة أخيرة في «مجدولة لاحقاً» بلا تاريخ استحقاق مختوم — محسوبة في العدد والرابط، ولا تدخل الترتيب حتى يختم موعدها.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-3.5 py-3 text-sm text-muted-foreground">
            لا إرسال قادم في {s.scopeLabel} الآن — لا معتمدة جاهزة ولا خطوة مجدولة ولا رسالة أخيرة مستحقة بموعد.
            {s.counts.scheduledLater > 0 ? <> «مجدولة لاحقاً» فيها {s.counts.scheduledLater} بمواعيد لاحقة.</> : null}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
