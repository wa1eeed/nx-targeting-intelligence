"use client";

import { useState } from "react";
import { MailCheck, AlertTriangle, Send } from "lucide-react";

const field =
  "min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-[15px] text-neutral-900 outline-none transition focus:border-[#1e3a5f] focus:ring-2 focus:ring-[#1e3a5f]/25";

/** Public subscribe form — explicit consent required, double opt-in.
 *  The confirm token is never shown here; it is delivered through an
 *  approved path by the owner side. */
export function SubscribeForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"pending" | "confirmed" | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setError("الاشتراك يحتاج موافقتك الصريحة — علّم على خانة الموافقة أولاً.");
      return;
    }
    setBusy(true); setError(null);
    const utm: Record<string, string> = {};
    const params = new URLSearchParams(window.location.search);
    for (const k of ["source", "medium", "campaign", "term", "content"]) {
      const v = params.get(`utm_${k}`);
      if (v) utm[k] = v;
    }
    try {
      const res = await fetch("/api/subscribers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, consent: true, consentSource: "subscribe-page", utm }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) setError(data.error || "تعذّر إتمام الاشتراك — حاول مرة ثانية.");
      else setDone(data.status === "confirmed" ? "confirmed" : "pending");
    } catch {
      setError("تعذّر الاتصال — تأكد من الشبكة وحاول مرة ثانية.");
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="py-6 text-center" role="status">
        <MailCheck className="mx-auto size-14 text-emerald-600" aria-hidden />
        <h2 className="mt-3 text-2xl font-extrabold text-[#16314f]">
          {done === "confirmed" ? "اشتراكك مؤكد أصلاً" : "وصلنا طلب اشتراكك"}
        </h2>
        <p className="mx-auto mt-2 max-w-md leading-relaxed text-neutral-600">
          {done === "confirmed"
            ? "بريدك مؤكد عندنا من قبل — ما يحتاج تسوي شي."
            : <>باقي خطوة وحدة: أكّد اشتراكك من رابط التأكيد اللي يوصلك على <span dir="ltr" className="font-semibold text-neutral-800">{email}</span> خلال 48 ساعة. بدون التأكيد ما نرسل لك شي.</>}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor="sub-name" className="mb-1.5 block text-sm font-semibold text-neutral-800">الاسم (اختياري)</label>
        <input id="sub-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field} />
      </div>
      <div>
        <label htmlFor="sub-email" className="mb-1.5 block text-sm font-semibold text-neutral-800">البريد الإلكتروني</label>
        <input id="sub-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required dir="ltr" autoComplete="email" className={field} />
      </div>
      <div>
        <label htmlFor="sub-phone" className="mb-1.5 block text-sm font-semibold text-neutral-800">رقم الجوال (اختياري)</label>
        <input id="sub-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" autoComplete="tel" className={field} />
      </div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-3">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-[#1e3a5f]" aria-describedby="sub-consent-desc" />
        <span className="text-sm leading-relaxed text-neutral-800">
          <b>أوافق صراحة</b> على استقبال رسائل من NX Solutions على بريدي.
          <span id="sub-consent-desc" className="block text-neutral-500">
            بنطلب منك تأكيد الاشتراك برابط يوصلك على بريدك (تأكيد مزدوج)، وتقدر تلغي بأي وقت.
          </span>
        </span>
      </label>
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 font-semibold text-red-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}
        </p>
      ) : null}
      <button type="submit" disabled={busy}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1e3a5f] px-5 text-[15px] font-extrabold text-white transition hover:brightness-110 disabled:opacity-60">
        <Send className="size-4" aria-hidden />{busy ? "قاعد يسجل…" : "اشترك"}
      </button>
      <p className="text-center text-sm text-neutral-500">بياناتك عند NX Solutions فقط، وما نبيعها ولا نشاركها.</p>
    </form>
  );
}
