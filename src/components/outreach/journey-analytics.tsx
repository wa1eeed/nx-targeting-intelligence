import { Zap, FileEdit, MailOpen, MousePointerClick, Send, Clock, CalendarClock, BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/page-header";
import { getJourneyAnalytics } from "@/lib/services/outreach-journey";

function Metric({ label, value, suffix, tone }: { label: string; value: number; suffix?: string; tone?: string }) {
  return (
    <div className="text-center">
      <div className={`text-lg font-extrabold tabular-nums ${tone ?? ""}`}>
        {value}
        {suffix ? <span className="text-xs font-bold">{suffix}</span> : null}
      </div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

function Bar({ label, pct, cls }: { label: string; pct: number; cls: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 text-[10px] text-muted-foreground shrink-0">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${cls}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <span className="w-9 text-[10px] tabular-nums text-left shrink-0">{pct}%</span>
    </div>
  );
}

export async function JourneyAnalytics({ campaignId }: { campaignId: string }) {
  const a = await getJourneyAnalytics(campaignId);

  if (!a.enabled) {
    return (
      <EmptyState
        icon={<BarChart3 className="size-6" />}
        title="لا مسار مفعّل"
        description="فعّل مسار التسويق لهذه الحملة وأضف خطواته، لتظهر هنا أرقام أداء كل خطوة."
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
          <div className="text-xl font-extrabold tabular-nums">{a.totals.sent}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">مُرسلة عبر المسار</div>
        </div>
        <div className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
          <div className="text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">{a.totals.openRate}%</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">معدّل الفتح</div>
        </div>
        <div className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
          <div className="text-xl font-extrabold tabular-nums text-primary">{a.totals.clickRate}%</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">معدّل النقر</div>
        </div>
        <div className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
          <div className="text-xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">{a.totals.scheduled}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">مجدولة قادمة</div>
        </div>
      </div>

      {/* Per-step */}
      <div className="space-y-2.5">
        {a.steps.map((s, i) => (
          <div key={s.stepId} className="rounded-xl border border-border/60 bg-muted/20 p-3.5">
            <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="flex size-5 items-center justify-center rounded-md bg-primary/12 text-primary text-[11px] font-bold shrink-0">{i + 1}</span>
                  <span className="text-sm font-semibold truncate">{s.name}</span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${s.action === "auto_send" ? "bg-primary/12 text-primary" : "bg-amber-500/12 text-amber-600 dark:text-amber-400"}`}>
                    {s.action === "auto_send" ? <Zap className="size-3" /> : <FileEdit className="size-3" />}
                    {s.action === "auto_send" ? "إرسال آلي" : "للمراجعة"}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px] text-muted-foreground ps-7">
                  <span className="inline-flex items-center gap-1"><Clock className="size-3" />{s.trigger}</span>
                  {s.delayMinutes > 0 ? <span>· مهلة {s.delayMinutes}د</span> : null}
                  {s.scheduled > 0 ? (
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400"><CalendarClock className="size-3" />{s.scheduled} مجدولة</span>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Metric label="مُرسلة" value={s.sent} />
                <Metric label="فُتحت" value={s.opened} suffix={s.sent ? ` · ${s.openRate}%` : ""} tone="text-emerald-600 dark:text-emerald-400" />
                <Metric label="نُقر" value={s.clicked} suffix={s.sent ? ` · ${s.clickRate}%` : ""} tone="text-primary" />
              </div>
            </div>
            {s.sent ? (
              <div className="space-y-1.5 ps-7">
                <Bar label="فُتحت" pct={s.openRate} cls="bg-emerald-500/70" />
                <Bar label="نُقر" pct={s.clickRate} cls="bg-primary/70" />
                {s.bounced ? (
                  <div className="text-[10px] text-destructive flex items-center gap-1 pt-0.5"><Send className="size-3" />{s.bounced} ارتداد/شكوى</div>
                ) : null}
              </div>
            ) : (
              <div className="ps-7 text-[11px] text-muted-foreground flex items-center gap-1.5">
                <MailOpen className="size-3.5" />لم تُرسَل أي رسالة من هذه الخطوة بعد.
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
