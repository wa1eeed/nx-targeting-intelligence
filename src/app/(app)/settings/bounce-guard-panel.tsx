import { ShieldCheck, ShieldAlert } from "lucide-react";
import { getBounceGuardState } from "@/lib/services/email-gate";

/**
 * Bounce guard inside the deliverability center (2026-12-29): live 7-day
 * state from getBounceGuardState — blocked shows the Arabic reason + next
 * step; clear shows the numbers and the rule so the owner sees how close
 * he is before it ever trips. Display only; the guard itself acts in the
 * sending path.
 */
export async function BounceGuardPanel() {
  const g = await getBounceGuardState().catch(() => null);
  if (!g) {
    return (
      <div role="alert" className="mb-4 rounded-2xl border border-amber-500/40 bg-amber-500/[0.06] px-5 py-4 text-sm">
        تعذّر جلب حالة حارس الارتداد الحين — حدّث الصفحة، وإن تكرر راجِع لوحة الصحة.
      </div>
    );
  }
  return (
    <div role="status" className={`mb-4 rounded-2xl border p-4 text-[13px] leading-relaxed sm:p-5 ${g.blocked ? "border-destructive/40 bg-destructive/[0.05]" : "border-emerald-500/30 bg-emerald-500/[0.04]"}`}>
      <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
        {g.blocked
          ? <ShieldAlert className="size-5 text-destructive" aria-hidden />
          : <ShieldCheck className="size-5 text-emerald-600" aria-hidden />}
        حارس الارتداد: {g.blocked ? "الإرسال التلقائي واقف مؤقتاً" : "شغال وما وقّف شي"}
        <span className="num rounded-full bg-muted px-2 py-0.5 text-[13px] font-extrabold">
          آخر {g.windowDays} أيام: {g.bounced} ارتداد من {g.sent} مرسلة ({g.bounceRatePct}٪)
        </span>
      </p>
      {g.blocked ? (
        <>
          <p className="mt-1.5">{g.reasonAr}</p>
          <p className="mt-1"><b>الخطوة التالية:</b> {g.nextStepAr}</p>
        </>
      ) : (
        <p className="mt-1.5 text-muted-foreground">
          القاعدة: إذا تجاوز الارتداد {g.maxRatePct}٪ آخر {g.windowDays} أيام وبعينة {g.minSample} رسالة فأكثر، يوقف الحارس الإرسال التلقائي مؤقتاً ويعلمك هنا وبالإشعارات.
          {g.sent < g.minSample ? ` العينة الحالية (${g.sent}) أصغر من الحد، فالنسبة ما تحكم بعد.` : " أنت تحت الحد الحين."}
          {" "}الخطوة التالية: لا شي — كمّل ضمن حدودك، ونظّف أي عناوين ترتد قبل ما تكبّر الإرسال.
        </p>
      )}
    </div>
  );
}
