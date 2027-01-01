import { ShieldAlert, Gauge } from "lucide-react";
import { getDispatcherStatus } from "@/lib/services/settings";

/**
 * Dispatcher truth panel (live audit 2026-12-29): the global layer alone
 * (300/day, 09:00–17:00, Sun–Thu) read as contradicting the owner's
 * campaign limits, and «شغال» hid the delivery stop. This panel names
 * the governing layer, shows each active campaign's effective caps
 * (narrower wins), and states the exact current stop reason.
 */
export async function DispatcherStatusPanel() {
  const s = await getDispatcherStatus().catch(() => null);
  if (!s) return null;
  const blocked = s.automatedSendingBlockedNow;
  return (
    <div
      role="status"
      className={`mb-4 rounded-[22px] border p-4 text-[13px] leading-relaxed sm:p-5 ${
        blocked ? "border-destructive/40 bg-destructive/[0.05]" : "border-border bg-card"
      }`}
    >
      <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
        {blocked ? (
          <ShieldAlert className="size-5 text-destructive" aria-hidden />
        ) : (
          <Gauge className="size-5 text-primary" aria-hidden />
        )}
        حالة الإرسال التلقائي الآن
        {blocked ? (
          <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[13px] font-extrabold text-destructive">
            الإرسال التلقائي واقف لارتفاع الرسائل المرتدة أو الشكاوى
          </span>
        ) : null}
      </p>
      <p className="mt-1.5">{s.stateAr}</p>
      <p className="mt-1.5 text-muted-foreground">{s.governingLayerAr}</p>
      <p className="mt-1 text-muted-foreground">{s.globalLayerAr}</p>
      {s.campaigns.length ? (
        <ul className="mt-2 space-y-1.5">
          {s.campaigns.map((c) => (
            <li key={c.campaignId} className="rounded-[18px] border border-border/70 bg-background px-3 py-2">
              <b>{c.name}</b>
              {c.sendingPaused ? " — إرسالها موقف مؤقتاً" : ""}: الحد الفعلي{" "}
              <span className="num font-extrabold">{c.effectiveDailyCap}/يوم</span>
              {c.effectiveHourlyCap ? (
                <>
                  {" "}و<span className="num font-extrabold">{c.effectiveHourlyCap}/ساعة</span>
                </>
              ) : null}
              {" "}(حملة {c.campaignDailyLimit}/يوم{c.campaignHourlyLimit ? ` و${c.campaignHourlyLimit}/ساعة` : ""}،
              الحاكم يومياً: {c.dailyGovernedBy === "campaign" ? "الحملة" : c.dailyGovernedBy === "global" ? "السقف العام" : "متساويان"}) ·
              نافذتها <span className="num">{c.windowStart}–{c.windowEnd}</span> · {c.sendDaysLabel} · تباعد {c.spacingMinutes} دقائق
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-muted-foreground">ما فيه حملة نشطة الحين — القيم العامة أدناه هي الافتراضيات والسقف الإجمالي.</p>
      )}
    </div>
  );
}
