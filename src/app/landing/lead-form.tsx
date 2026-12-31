"use client";
import { useFormState, useFormStatus } from "react-dom";
import { submitLandingLeadAction } from "@/lib/actions/landing-pages";
import { useSearchParams } from "next/navigation";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-[10px] bg-[#1d4470] px-5 text-[15px] font-bold text-white transition hover:brightness-110 disabled:opacity-60">
      {pending ? "جارٍ الإرسال…" : "أرسل طلب التواصل"}
    </button>
  );
}

const field = "min-h-11 w-full rounded-[10px] border border-neutral-300 bg-white px-3 text-[15px] text-neutral-900 outline-none focus:border-[#1d4470] focus:ring-2 focus:ring-[#1d4470]/25";

/** Public lead-capture form appended to every published landing page.
 *  Stores the lead + notifies the owner in-platform; sends no email. */
export function LandingLeadForm({ slug }: { slug: string }) {
  const utm = useSearchParams();
  const [state, action] = useFormState(submitLandingLeadAction, null as { ok?: boolean; duplicate?: boolean; error?: string } | null);
  if (state?.ok) {
    return (
      <section dir="rtl" className="mx-auto max-w-xl px-5 py-14 text-center" style={{ fontFamily: "'Tajawal', system-ui, sans-serif" }}>
        <h2 className="text-2xl font-extrabold text-[#1d4470]">وصلنا طلبك، شكراً لك</h2>
        <p className="mt-2 text-neutral-600">{state.duplicate ? "طلبك مسجّل عندنا من قبل — بنتواصل معك قريباً." : "بنتواصل معك قريباً على بياناتك."}</p>
      </section>
    );
  }
  return (
    <section id="lead-form" dir="rtl" className="mx-auto max-w-xl px-5 py-14" style={{ fontFamily: "'Tajawal', system-ui, sans-serif" }}><div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-center text-2xl font-extrabold text-[#1d4470]">اطلب التواصل</h2>
      <p className="mt-2 text-center text-neutral-600">اترك بياناتك وبنتواصل معك. بياناتك عندنا بس، وما نشاركها مع أحد.</p>
      <form action={action} className="mt-6 space-y-3">
        <input type="hidden" name="slug" value={slug} />
        {["utm_source","utm_medium","utm_campaign","utm_content"].map((k) => utm.get(k) ? <input key={k} type="hidden" name={k} value={utm.get(k)!} /> : null)}
        {/* Honeypot: hidden from people, bots fill it */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <div>
          <label htmlFor="lead-name" className="mb-1.5 block text-sm font-semibold text-neutral-800">الاسم</label>
          <input id="lead-name" name="name" required autoComplete="name" className={field} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="lead-email" className="mb-1.5 block text-sm font-semibold text-neutral-800">البريد الإلكتروني</label>
            <input id="lead-email" name="email" type="email" dir="ltr" autoComplete="email" className={field} />
          </div>
          <div>
            <label htmlFor="lead-phone" className="mb-1.5 block text-sm font-semibold text-neutral-800">رقم الجوال</label>
            <input id="lead-phone" name="phone" type="tel" dir="ltr" autoComplete="tel" className={field} />
          </div>
        </div>
        <div>
          <label htmlFor="lead-message" className="mb-1.5 block text-sm font-semibold text-neutral-800">رسالتك (اختياري)</label>
          <textarea id="lead-message" name="message" rows={3} className={`${field} py-2`} />
        </div>
        {state?.error ? <p role="alert" className="text-sm font-semibold text-red-700">{state.error}</p> : null}
        <Submit />
      </form>
      </div>
    </section>
  );
}
