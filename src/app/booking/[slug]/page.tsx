import type { Metadata } from "next";
import { CalendarClock, Clock, Globe2 } from "lucide-react";
import { getAvailableSlots } from "@/lib/services/booking";
import { BookingForm } from "./booking-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const res = await getAvailableSlots(params.slug).catch(() => null);
  return {
    title: res?.settings?.title ?? "حجز اجتماع",
    description: res?.settings?.description || "احجز مكالمة قصيرة مع NX Solutions في الوقت اللي يناسبك.",
  };
}

/** Public booking page — real slots from owner settings, conflict-safe.
 *  Mobile-first, RTL, 44px targets. Sends nothing; owner confirms. */
export default async function BookingPage({ params }: { params: { slug: string } }) {
  const res = await getAvailableSlots(params.slug).catch(() => null);

  return (
    <main dir="rtl" className="min-h-dvh bg-[#f4f7fb] text-neutral-900">
      <div className="bg-[#16314f] text-white">
        <div className="mx-auto max-w-2xl px-5 py-10 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/25">
            <CalendarClock className="size-7" aria-hidden />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight">
            {res?.settings?.title ?? "احجز مكالمة قصيرة"}
          </h1>
          {res?.settings?.description ? (
            <p className="mx-auto mt-2 max-w-lg leading-relaxed text-white/80">{res.settings.description}</p>
          ) : (
            <p className="mx-auto mt-2 max-w-lg leading-relaxed text-white/80">
              اختر الوقت اللي يناسبك، ونتواصل معك للتأكيد.
            </p>
          )}
          {res?.enabled ? (
            <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-semibold text-white/85">
              <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{res.settings.durationMinutes} دقيقة</span>
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="size-4" aria-hidden />
                بتوقيت {res.settings.timezone === "Asia/Riyadh" ? "الرياض" : res.settings.timezone}
              </span>
            </p>
          ) : null}
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-4 pb-14 sm:px-5">
        <section className="-mt-5 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_12px_40px_-16px_rgba(22,49,79,0.35)] sm:p-7">
          {!res || !res.enabled ? (
            <div className="py-8 text-center" role="status">
              <CalendarClock className="mx-auto size-14 text-neutral-400" aria-hidden />
              <h2 className="mt-3 text-xl font-extrabold text-[#16314f]">الحجز غير مفعّل حالياً</h2>
              <p className="mx-auto mt-1.5 max-w-md leading-relaxed text-neutral-600">
                صفحة الحجز موقوفة مؤقتاً. تواصل معنا مباشرة ونرتب لك وقتاً يناسبك.
              </p>
            </div>
          ) : (
            <BookingForm
              slug={params.slug}
              title={res.settings.title}
              durationMinutes={res.settings.durationMinutes}
              timezone={res.settings.timezone}
              initialSlots={res.slots}
            />
          )}
        </section>
        <p className="mt-6 text-center text-sm text-neutral-500">
          NX Solutions — <span dir="ltr">www.nx.sa</span>
        </p>
      </div>
    </main>
  );
}
