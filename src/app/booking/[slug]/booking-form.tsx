"use client";

import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, AlertTriangle, Clock, XCircle, RefreshCw } from "lucide-react";

export type Slot = { startsAt: string; endsAt: string; localLabel: string };

const field =
  "min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-[15px] text-neutral-900 outline-none transition focus:border-[#1e3a5f] focus:ring-2 focus:ring-[#1e3a5f]/25";

function dayKey(iso: string, tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));
}
function dayLabel(iso: string, tz: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
}
function timeLabel(iso: string, tz: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

export function BookingForm({ slug, title, durationMinutes, timezone, initialSlots }: {
  slug: string; title: string; durationMinutes: number; timezone: string; initialSlots: Slot[];
}) {
  const [slots, setSlots] = useState(initialSlots);
  const [day, setDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; startsAt: string; endsAt: string; cancelToken: string } | null>(null);
  const [cancelled, setCancelled] = useState(false);

  const days = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of slots) {
      const k = dayKey(s.startsAt, timezone);
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()].map(([key, daySlots]) => ({ key, label: dayLabel(daySlots[0].startsAt, timezone), slots: daySlots }));
  }, [slots, timezone]);

  const activeDay = days.find((d) => d.key === day) ?? days[0];

  const refreshSlots = async () => {
    try {
      const res = await fetch(`/api/booking/${encodeURIComponent(slug)}`);
      const data = await res.json();
      if (Array.isArray(data.slots)) setSlots(data.slots);
    } catch { /* keep current list */ }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) { setError("اختر يوماً ووقتاً أولاً."); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/booking/${encodeURIComponent(slug)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, companyName, notes, startsAt: selected.startsAt }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "تعذّر إتمام الحجز — حاول مرة ثانية.");
        setSelected(null);
        await refreshSlots();
      } else {
        setDone({ id: data.booking.id, startsAt: data.booking.startsAt, endsAt: data.booking.endsAt, cancelToken: data.cancelToken });
      }
    } catch {
      setError("تعذّر الاتصال — تأكد من الشبكة وحاول مرة ثانية.");
    } finally { setBusy(false); }
  };

  const cancel = async () => {
    if (!done) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/booking/${encodeURIComponent(slug)}/cancel`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: done.id, cancelToken: done.cancelToken }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) setError(data.error || "تعذّر إلغاء الحجز.");
      else setCancelled(true);
    } catch {
      setError("تعذّر الاتصال — حاول مرة ثانية.");
    } finally { setBusy(false); }
  };

  if (cancelled) {
    return (
      <div className="py-8 text-center" role="status">
        <XCircle className="mx-auto size-14 text-neutral-400" aria-hidden />
        <h2 className="mt-3 text-xl font-extrabold text-[#16314f]">أُلغي حجزك</h2>
        <p className="mt-1.5 text-neutral-600">تحرر الموعد. تقدر تحجز وقتاً ثانياً متى ما ناسبك.</p>
        <button type="button" onClick={() => { setCancelled(false); setDone(null); setSelected(null); refreshSlots(); }}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1e3a5f] px-5 font-bold text-white transition hover:brightness-110">
          <RefreshCw className="size-4" aria-hidden />حجز موعد ثاني
        </button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="py-6 text-center" role="status">
        <CheckCircle2 className="mx-auto size-14 text-emerald-600" aria-hidden />
        <h2 className="mt-3 text-2xl font-extrabold text-[#16314f]">تم حجز موعدك، {name.split(" ")[0]}</h2>
        <div className="mx-auto mt-4 max-w-sm space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-[15px] text-neutral-800">
          <p className="font-extrabold">{title}</p>
          <p>{dayLabel(done.startsAt, timezone)}</p>
          <p className="tabular-nums">{timeLabel(done.startsAt, timezone)} إلى {timeLabel(done.endsAt, timezone)} · {durationMinutes} دقيقة</p>
          <p className="text-sm text-neutral-600">بتوقيت {timezone === "Asia/Riyadh" ? "الرياض" : timezone}</p>
        </div>
        <p className="mx-auto mt-4 max-w-md leading-relaxed text-neutral-600">
          سجلنا الحجز وبنتواصل معك للتأكيد على <span dir="ltr" className="font-semibold text-neutral-800">{email}</span>.
          إذا تغير ظرفك، ألغِ الحجز من هنا عشان يتحرر الموعد.
        </p>
        {error ? <p role="alert" className="mt-3 font-semibold text-red-700">{error}</p> : null}
        <button type="button" disabled={busy} onClick={cancel}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-neutral-300 px-5 font-bold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-60">
          <XCircle className="size-4" aria-hidden />{busy ? "قاعد يلغي…" : "إلغاء هذا الحجز"}
        </button>
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="py-8 text-center" role="status">
        <CalendarClock className="mx-auto size-14 text-neutral-400" aria-hidden />
        <h2 className="mt-3 text-xl font-extrabold text-[#16314f]">المواعيد ممتلئة حالياً</h2>
        <p className="mx-auto mt-1.5 max-w-md leading-relaxed text-neutral-600">
          ما فيه مواعيد متاحة في الفترة الجاية. جرّب ترجع بعد فترة، أو تواصل معنا مباشرة ونرتب لك وقتاً.
        </p>
        <button type="button" onClick={refreshSlots}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-neutral-300 px-5 font-bold text-neutral-700 transition hover:bg-neutral-50">
          <RefreshCw className="size-4" aria-hidden />تحديث المواعيد
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset>
        <legend className="mb-2.5 flex items-center gap-2 font-extrabold text-[#16314f]">
          <CalendarClock className="size-5" aria-hidden />1) اختر اليوم
        </legend>
        <div className="flex gap-2 overflow-x-auto pb-2" role="radiogroup" aria-label="أيام متاحة">
          {days.map((d) => {
            const on = activeDay?.key === d.key;
            return (
              <button key={d.key} type="button" role="radio" aria-checked={on}
                onClick={() => { setDay(d.key); setSelected(null); }}
                className={`min-h-11 shrink-0 rounded-xl border px-4 py-2 text-sm font-bold transition ${
                  on ? "border-[#1e3a5f] bg-[#1e3a5f] text-white" : "border-neutral-300 bg-white text-neutral-700 hover:border-[#1e3a5f]/50"}`}>
                {d.label}
                <span className={`block text-xs font-semibold ${on ? "text-white/75" : "text-neutral-500"}`}>{d.slots.length} موعد</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 flex items-center gap-2 font-extrabold text-[#16314f]">
          <Clock className="size-5" aria-hidden />2) اختر الوقت
          <span className="text-sm font-semibold text-neutral-500">({durationMinutes} دقيقة · بتوقيت {timezone === "Asia/Riyadh" ? "الرياض" : timezone})</span>
        </legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="أوقات متاحة">
          {(activeDay?.slots ?? []).map((s) => {
            const on = selected?.startsAt === s.startsAt;
            return (
              <button key={s.startsAt} type="button" role="radio" aria-checked={on} onClick={() => setSelected(s)}
                className={`min-h-11 rounded-xl border px-2 py-2 text-sm font-bold tabular-nums transition ${
                  on ? "border-[#1e3a5f] bg-[#1e3a5f] text-white" : "border-neutral-300 bg-white text-neutral-700 hover:border-[#1e3a5f]/50"}`}>
                {timeLabel(s.startsAt, timezone)}
              </button>
            );
          })}
        </div>
        {selected ? (
          <p className="mt-2.5 rounded-xl bg-[#1e3a5f]/[0.06] px-3.5 py-2.5 text-sm font-bold text-[#16314f]" role="status">
            موعدك المختار: {selected.localLabel}
          </p>
        ) : null}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-1 font-extrabold text-[#16314f]">3) بياناتك</legend>
        <div>
          <label htmlFor="bk-name" className="mb-1.5 block text-sm font-semibold text-neutral-800">الاسم</label>
          <input id="bk-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" className={field} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="bk-email" className="mb-1.5 block text-sm font-semibold text-neutral-800">البريد الإلكتروني</label>
            <input id="bk-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required dir="ltr" autoComplete="email" className={field} />
          </div>
          <div>
            <label htmlFor="bk-phone" className="mb-1.5 block text-sm font-semibold text-neutral-800">رقم الجوال (اختياري)</label>
            <input id="bk-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" autoComplete="tel" className={field} />
          </div>
        </div>
        <div>
          <label htmlFor="bk-company" className="mb-1.5 block text-sm font-semibold text-neutral-800">الشركة (اختياري)</label>
          <input id="bk-company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} autoComplete="organization" className={field} />
        </div>
        <div>
          <label htmlFor="bk-notes" className="mb-1.5 block text-sm font-semibold text-neutral-800">وش حاب نركز عليه؟ (اختياري)</label>
          <textarea id="bk-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={`${field} py-2`} />
        </div>
      </fieldset>

      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 font-semibold text-red-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}
        </p>
      ) : null}

      <button type="submit" disabled={busy || !selected}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1e3a5f] px-5 text-[15px] font-extrabold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
        <CalendarClock className="size-5" aria-hidden />
        {busy ? "قاعد يحجز…" : selected ? `تأكيد الحجز — ${selected.localLabel}` : "اختر وقتاً أولاً"}
      </button>
      <p className="text-center text-sm text-neutral-500">بياناتك عند NX Solutions فقط، وتقدر تلغي الحجز بعد تأكيده.</p>
    </form>
  );
}
