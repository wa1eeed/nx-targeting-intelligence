import type { Metadata } from "next";
import { MailPlus } from "lucide-react";
import { SubscribeForm } from "./subscribe-form";

export const metadata: Metadata = {
  title: "الاشتراك في نشرة NX Solutions",
  description: "اشترك بموافقتك الصريحة، وأكّد اشتراكك من رابط يوصلك على بريدك.",
};

/** Public subscribe page — explicit consent + double opt-in, mobile-first RTL. */
export default function SubscribePage() {
  return (
    <main dir="rtl" className="min-h-dvh bg-[#f4f7fb] text-neutral-900">
      <div className="bg-[#16314f] text-white">
        <div className="mx-auto max-w-xl px-5 py-10 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/25">
            <MailPlus className="size-7" aria-hidden />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight">نشرة NX Solutions</h1>
          <p className="mx-auto mt-2 max-w-md leading-relaxed text-white/80">
            أفكار عملية عن أنظمة تشتغل عنك وتجيب عملاء — بدون إزعاج، وتلغي متى ما حبيت.
          </p>
        </div>
      </div>
      <div className="mx-auto max-w-xl px-4 pb-14 sm:px-5">
        <section className="-mt-5 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_12px_40px_-16px_rgba(22,49,79,0.35)] sm:p-7">
          <SubscribeForm />
        </section>
        <p className="mt-6 text-center text-sm text-neutral-500">
          NX Solutions — <span dir="ltr">www.nx.sa</span>
        </p>
      </div>
    </main>
  );
}
