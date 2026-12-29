"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarClock, Copy, Check, XCircle, Building2, Target } from "lucide-react";
import { updateBookingSettingsAction, cancelBookingAction } from "@/lib/actions/growth-complete";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Meeting booking: settings + public link + bookings list.
 *  Booking creates a reminder task + notification; no confirmation email
 *  is auto-sent (confirmation rides existing approved paths). */

export type BookingSettingsItem = {
  slug: string; enabled: boolean; title: string; description: string | null;
  durationMinutes: number; bufferMinutes: number; minNoticeHours: number;
  maxDaysAhead: number; timezone: string; weeklyHours: Record<string, [string, string][]>;
};
export type BookingItem = {
  id: string; name: string; email: string; phone: string | null; companyName: string | null;
  companyId: string | null; opportunityId: string | null;
  startsAt: string; endsAt: string; status: string; notes: string | null;
};

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function fmt(iso: string): string {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit",
  }).format(new Date(iso));
}

export function BookingPanel({ settings, bookings, publicPath }: {
  settings: BookingSettingsItem; bookings: BookingItem[]; publicPath: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [title, setTitle] = useState(settings.title);
  const [description, setDescription] = useState(settings.description ?? "");
  const [duration, setDuration] = useState(String(settings.durationMinutes));
  const [buffer, setBuffer] = useState(String(settings.bufferMinutes));
  const [minNotice, setMinNotice] = useState(String(settings.minNoticeHours));
  const [maxDays, setMaxDays] = useState(String(settings.maxDaysAhead));
  const [timezone, setTimezone] = useState(settings.timezone);
  const [hours, setHours] = useState<Record<string, { on: boolean; from: string; to: string }>>(() =>
    Object.fromEntries(DAYS.map((_, i) => {
      const r = settings.weeklyHours?.[String(i)]?.[0];
      return [String(i), { on: !!r, from: r?.[0] ?? "09:00", to: r?.[1] ?? "17:00" }];
    })));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);

  const save = () => {
    const weekly: Record<string, [string, string][]> = {};
    for (const [d, h] of Object.entries(hours)) if (h.on) weekly[d] = [[h.from, h.to]];
    if (enabled && Object.keys(weekly).length === 0) {
      setMsg({ ok: false, text: "الحجز مفعّل لكن ما فيه أي يوم متاح — فعّل يوماً واحداً على الأقل أو أوقف الحجز." });
      return;
    }
    for (const [d, h] of Object.entries(hours)) {
      if (h.on && h.from >= h.to) {
        setMsg({ ok: false, text: `ساعات ${DAYS[Number(d)]} غير منطقية: وقت البداية لازم يكون قبل النهاية.` });
        return;
      }
    }
    start(async () => {
      const fd = new FormData();
      fd.set("slug", settings.slug);
      fd.set("enabled", enabled ? "1" : "0");
      fd.set("title", title); fd.set("description", description);
      fd.set("durationMinutes", duration); fd.set("bufferMinutes", buffer);
      fd.set("minNoticeHours", minNotice); fd.set("maxDaysAhead", maxDays);
      fd.set("timezone", timezone); fd.set("weeklyHours", JSON.stringify(weekly));
      try {
        const r: any = await updateBookingSettingsAction(fd);
        if (r?.ok === false) setMsg({ ok: false, text: r.error ?? "ما انحفظت الإعدادات." });
        else { setMsg({ ok: true, text: enabled ? "حُفظت الإعدادات والحجز مفعّل — الرابط تحت جاهز للمشاركة." : "حُفظت الإعدادات والحجز موقوف — الرابط ما يقبل حجوزات." }); router.refresh(); }
      } catch { setMsg({ ok: false, text: "تعذّر الحفظ — حدّث الصفحة وحاول مرة ثانية." }); }
    });
  };

  const upcoming = bookings.filter((b) => b.status === "confirmed" && new Date(b.startsAt).getTime() >= Date.now() - 3600000);
  const past = bookings.filter((b) => !upcoming.includes(b));

  return (
    <section aria-label="حجز اجتماع" className="mt-4 rounded-2xl border border-border/70 bg-card p-4 card-elev">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <CalendarClock className="size-5 text-primary" aria-hidden />
        <h2 className="text-base font-extrabold">حجز اجتماع</h2>
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-extrabold", enabled ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "bg-muted text-muted-foreground")}>
          {enabled ? "مفعّل" : "موقوف"}
        </span>
        <span className="ms-auto text-xs font-bold tabular-nums text-muted-foreground">{upcoming.length} حجز قادم</span>
      </div>
      <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
        رابط عام يختار منه العميل موعده بنفسه، مع منع تعارض. الحجز ينشئ لك مهمة تذكير وإشعاراً ويوقف متابعات المطاردة،
        ولا يُرسل بريد تأكيد تلقائياً — التأكيد منك بمسار معتمد.
      </p>

      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-muted/40 px-3 py-2">
        <span className="text-xs font-bold">رابط الحجز:</span>
        <code dir="ltr" className="min-w-0 flex-1 truncate text-[13px] font-semibold">{publicPath}</code>
        <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          onClick={async () => {
            try { await navigator.clipboard.writeText(new URL(publicPath, window.location.origin).toString()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
          }}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{copied ? "نُسخ الرابط" : "نسخ الرابط"}
        </button>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 text-sm font-bold">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="size-5 accent-[hsl(var(--primary))]" />
            تفعيل الحجز العام
          </label>
          <Field label="عنوان صفحة الحجز" htmlFor="bk-title">
            <Input id="bk-title" value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-11" placeholder="مثال: مكالمة تعريفية قصيرة" />
          </Field>
          <Field label="وصف قصير يراه العميل" htmlFor="bk-desc">
            <Textarea id="bk-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} dir="auto" placeholder="وش بيصير في الاجتماع وكم بياخذ" />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="مدة الاجتماع (دقيقة)" htmlFor="bk-duration">
              <Input id="bk-duration" type="number" min={5} max={240} value={duration} onChange={(e) => setDuration(e.target.value)} className="min-h-11" />
            </Field>
            <Field label="فاصل بين الاجتماعات (دقيقة)" htmlFor="bk-buffer">
              <Input id="bk-buffer" type="number" min={0} max={240} value={buffer} onChange={(e) => setBuffer(e.target.value)} className="min-h-11" />
            </Field>
            <Field label="أقل مهلة قبل الموعد (ساعة)" htmlFor="bk-notice">
              <Input id="bk-notice" type="number" min={0} max={720} value={minNotice} onChange={(e) => setMinNotice(e.target.value)} className="min-h-11" />
            </Field>
            <Field label="أبعد موعد متاح (يوم)" htmlFor="bk-maxdays">
              <Input id="bk-maxdays" type="number" min={1} max={180} value={maxDays} onChange={(e) => setMaxDays(e.target.value)} className="min-h-11" />
            </Field>
          </div>
          <Field label="المنطقة الزمنية" htmlFor="bk-tz">
            <Input id="bk-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} dir="ltr" className="min-h-11" />
          </Field>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="mb-1 text-sm font-bold">أيام وساعات الاستقبال</legend>
          {DAYS.map((day, i) => {
            const h = hours[String(i)];
            return (
              <div key={day} className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 px-3 py-1.5">
                <label className="flex min-h-11 min-w-24 cursor-pointer items-center gap-2 text-sm font-bold">
                  <input type="checkbox" checked={h.on} className="size-5 accent-[hsl(var(--primary))]"
                    onChange={(e) => setHours((p) => ({ ...p, [String(i)]: { ...p[String(i)], on: e.target.checked } }))} />
                  {day}
                </label>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  من
                  <Input type="time" value={h.from} disabled={!h.on} aria-label={`بداية ${day}`} className="min-h-11 w-32"
                    onChange={(e) => setHours((p) => ({ ...p, [String(i)]: { ...p[String(i)], from: e.target.value } }))} />
                </label>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  إلى
                  <Input type="time" value={h.to} disabled={!h.on} aria-label={`نهاية ${day}`} className="min-h-11 w-32"
                    onChange={(e) => setHours((p) => ({ ...p, [String(i)]: { ...p[String(i)], to: e.target.value } }))} />
                </label>
                {!h.on ? <span className="text-xs text-muted-foreground">إجازة — ما فيه مواعيد</span> : null}
              </div>
            );
          })}
        </fieldset>
      </div>

      {msg ? <p role={msg.ok ? "status" : "alert"} className={cn("mt-3 rounded-lg px-3 py-2 text-[13px] font-semibold", msg.ok ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "bg-destructive/10 text-destructive")}>{msg.text}</p> : null}
      <Button type="button" className="mt-3 min-h-11" disabled={pending} onClick={save}>حفظ إعدادات الحجز</Button>

      <h3 className="mt-5 mb-2 text-sm font-extrabold">الحجوزات القادمة ({upcoming.length})</h3>
      {upcoming.length ? (
        <ul className="space-y-2">
          {upcoming.map((b) => (
            <li key={b.id} className="rounded-xl border border-border/70 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold">{b.name}</span>
                {b.companyName ? <span className="text-sm text-muted-foreground">{b.companyName}</span> : null}
                <span className="ms-auto text-sm font-bold tabular-nums">{fmt(b.startsAt)}</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span dir="ltr">{b.email}</span>
                {b.phone ? <span dir="ltr" className="tabular-nums">{b.phone}</span> : null}
                {b.companyId ? <Link href={`/targeting/${b.companyId}`} className="inline-flex items-center gap-1 font-semibold hover:text-primary"><Building2 className="size-3.5" aria-hidden />الشركة</Link> : null}
                {b.opportunityId ? <Link href={`/opportunities/${b.opportunityId}`} className="inline-flex items-center gap-1 font-semibold hover:text-primary"><Target className="size-3.5" aria-hidden />الفرصة</Link> : null}
              </div>
              {b.notes ? <p className="mt-1 text-[13px] leading-relaxed" dir="auto">{b.notes}</p> : null}
              <div className="mt-2 flex flex-wrap gap-2">
                {confirmCancel === b.id ? (
                  <>
                    <Button type="button" size="sm" variant="destructive" className="min-h-11" disabled={pending}
                      onClick={() => start(async () => {
                        const fd = new FormData(); fd.set("id", b.id);
                        const r: any = await cancelBookingAction(fd).catch(() => null);
                        setConfirmCancel(null);
                        setMsg(r?.ok === false ? { ok: false, text: r.error ?? "ما انلغى الحجز." } : { ok: true, text: "أُلغي الحجز — بلّغ العميل بنفسك، ما يُرسل إشعار تلقائي." });
                        router.refresh();
                      })}>
                      نعم، ألغِ الحجز
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => setConfirmCancel(null)}>تراجع</Button>
                  </>
                ) : (
                  <Button type="button" size="sm" variant="ghost" className="min-h-11 text-destructive" onClick={() => setConfirmCancel(b.id)}>
                    <XCircle className="size-4" aria-hidden />إلغاء الحجز
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-muted/40 px-4 py-3 text-sm leading-relaxed" role="status">
          ما فيه حجوزات قادمة. {enabled ? "انسخ رابط الحجز وشاركه مع العميل المهتم، وبيظهر حجزه هنا مع مهمة تذكير." : "فعّل الحجز وشارك الرابط، وبتظهر الحجوزات هنا."}
        </p>
      )}
      {past.length ? (
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-muted-foreground">حجوزات سابقة وملغاة ({past.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {past.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 px-3 py-2 text-sm">
                <span className="font-bold">{b.name}</span>
                <span className="text-muted-foreground tabular-nums">{fmt(b.startsAt)}</span>
                <span className={cn("ms-auto rounded-full px-2 py-0.5 text-[11px] font-extrabold", b.status === "cancelled" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>
                  {b.status === "cancelled" ? "ملغي" : "انتهى"}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
