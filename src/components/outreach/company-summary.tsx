"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Flame, Phone, MessageCircle } from "lucide-react";
import { logCallAction } from "@/lib/actions/growth-complete";
import { INTEREST_LABEL } from "@/lib/growth";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select, Field } from "@/components/ui/input";

/** Company summary strip: interest score with explained factors, mail
 *  engagement, open channel work, bookings, calls — plus log-a-call.
 *  WhatsApp stays manual: ready link only, recorded when the owner acts. */

export type CompanySummaryData = {
  interest: { score: number; level: string; factors: { key: string; label: string; points: number }[] };
  email: { sent: number; opened: number; clicked: number; replied: number; bounced: number };
  pendingChannelTasks: number; upcomingBookings: number; callLogs: number;
  nextFollowupAt: string | null;
};

export function CompanySummary({ companyId, phone, whatsappHref, data }: {
  companyId: string; phone: string; whatsappHref: string | null; data: CompanySummaryData;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [outcome, setOutcome] = useState("interested");
  const [summary, setSummary] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [followupAt, setFollowupAt] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { interest } = data;

  const logCall = () => start(async () => {
    setMsg(null);
    const fd = new FormData();
    fd.set("companyId", companyId);
    fd.set("phone", phone);
    fd.set("outcome", outcome);
    if (summary.trim()) fd.set("summary", summary.trim());
    if (nextAction.trim()) fd.set("nextAction", nextAction.trim());
    if (followupAt) fd.set("followupAt", new Date(followupAt).toISOString());
    try {
      const r: any = await logCallAction(fd);
      if (r?.ok === false) setMsg({ ok: false, text: r.error ?? "ما تسجلت المكالمة." });
      else {
        setMsg({ ok: true, text: "سُجلت المكالمة على الخط الزمني للشركة." });
        setSummary(""); setNextAction(""); setFollowupAt("");
        router.refresh();
      }
    } catch { setMsg({ ok: false, text: "تعذّر التسجيل — حدّث الصفحة وحاول مرة ثانية." }); }
  });

  return (
    <section aria-label="ملخص الشركة والاهتمام" className="mb-5 rounded-2xl border border-border/70 bg-card p-4 card-elev">
      <div className="flex flex-wrap items-center gap-2">
        <Flame className="size-5 text-amber-700 dark:text-amber-300" aria-hidden />
        <h2 className="text-base font-extrabold">اهتمام الشركة وملخصها</h2>
        <span className={`ms-auto rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums ${interest.level === "hot" ? "bg-amber-500/15 text-amber-800 dark:text-amber-200" : interest.level === "warm" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
          {interest.score}/100 · {INTEREST_LABEL[interest.level as keyof typeof INTEREST_LABEL] ?? interest.level}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`درجة الاهتمام ${interest.score} من 100`}>
        <div className={`h-full rounded-full ${interest.level === "hot" ? "bg-amber-500" : "bg-primary"}`} style={{ width: `${interest.score}%` }} />
      </div>
      {interest.factors.length ? (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="عوامل درجة الاهتمام">
          {interest.factors.map((f) => (
            <li key={f.key} className="rounded-full bg-muted/60 px-2 py-1 text-xs font-semibold">
              {f.label} <span className={`tabular-nums ${f.points < 0 ? "text-destructive" : "text-primary"}`}>{f.points > 0 ? `+${f.points}` : f.points}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">ما فيه تفاعل مسجل للحين — الدرجة تتحرك مع أول فتح أو نقر أو رد.</p>
      )}

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
        {[
          ["رسائل مرسلة", data.email.sent], ["فتح", data.email.opened], ["نقر", data.email.clicked],
          ["ردود", data.email.replied], ["مهام قنوات مفتوحة", data.pendingChannelTasks],
          ["حجوزات قادمة", data.upcomingBookings],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-muted/40 px-2 py-2">
            <dt className="text-[11px] font-bold leading-tight text-muted-foreground">{k}</dt>
            <dd className="text-base font-extrabold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
        مكالمات مسجلة: <b className="text-foreground tabular-nums">{data.callLogs}</b>
        {data.email.bounced ? <> · رسائل ارتدت: <b className="text-destructive tabular-nums">{data.email.bounced}</b></> : null}
        {data.nextFollowupAt ? <> · أقرب متابعة: <b className="text-foreground">{new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { timeZone: "Asia/Riyadh", day: "numeric", month: "long" }).format(new Date(data.nextFollowupAt))}</b></> : null}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {phone ? (
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
            <Phone className="size-4" aria-hidden /> اتصال <span dir="ltr" className="tabular-nums">{phone}</span>
          </a>
        ) : <span className="inline-flex min-h-11 items-center rounded-xl border border-dashed border-border px-3 text-xs text-muted-foreground">ما فيه رقم اتصال مسجل</span>}
        {whatsappHref ? (
          <a href={whatsappHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
            <MessageCircle className="size-4" aria-hidden /> واتساب يدوي
          </a>
        ) : null}
      </div>

      <details className="mt-3 rounded-xl border border-border/70 p-3">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-extrabold">
          <Phone className="size-4 text-primary" aria-hidden />سجّل مكالمة صارت
          <span className="text-xs font-semibold text-muted-foreground">تنحفظ على الخط الزمني، ونتيجتها قد تنشئ مهمة متابعة</span>
        </summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Field label="نتيجة المكالمة" htmlFor={`call-outcome-${companyId}`}>
            <Select id={`call-outcome-${companyId}`} value={outcome} onChange={(e) => setOutcome(e.target.value)} className="min-h-11 w-full">
              <option value="interested">مهتم</option>
              <option value="meeting_booked">حجز اجتماعاً</option>
              <option value="callback">طلب نرجع نتصل</option>
              <option value="not_now">التوقيت غير مناسب</option>
              <option value="not_interested">غير مهتم</option>
              <option value="other">أخرى</option>
            </Select>
          </Field>
          <Field label="موعد متابعة (اختياري)" htmlFor={`call-follow-${companyId}`}>
            <Input id={`call-follow-${companyId}`} type="datetime-local" value={followupAt} onChange={(e) => setFollowupAt(e.target.value)} className="min-h-11" />
          </Field>
          <Field label="وش صار في المكالمة؟" htmlFor={`call-summary-${companyId}`}>
            <Textarea id={`call-summary-${companyId}`} value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} dir="auto" placeholder="ملخص قصير بصوتك" />
          </Field>
          <Field label="الخطوة الجاية" htmlFor={`call-next-${companyId}`}>
            <Textarea id={`call-next-${companyId}`} value={nextAction} onChange={(e) => setNextAction(e.target.value)} rows={2} dir="auto" placeholder="مثال: إرسال العرض ثم مكالمة الخميس" />
          </Field>
        </div>
        {msg ? <p role={msg.ok ? "status" : "alert"} className={`mt-2 rounded-lg px-3 py-2 text-[13px] font-semibold ${msg.ok ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p> : null}
        <Button type="button" size="sm" className="mt-2 min-h-11" disabled={pending || !phone} onClick={logCall}>
          حفظ المكالمة على الخط الزمني
        </Button>
        {!phone ? <p className="mt-1 text-xs text-muted-foreground">أضف رقم اتصال للشركة أولاً عشان تسجل مكالمة.</p> : null}
      </details>
    </section>
  );
}
