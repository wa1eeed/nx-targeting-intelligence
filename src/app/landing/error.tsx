"use client";
import { NxLogo } from "@/components/nx-logo";

/** Public error boundary: Arabic, branded, no internal details. */
export default function LandingError({ reset }: { reset: () => void }) {
  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-white px-6 text-center text-neutral-900">
      <div>
        <NxLogo className="mx-auto mb-5 h-14 w-auto" />
        <h1 className="text-2xl font-extrabold">صار خطأ مؤقت</h1>
        <p className="mx-auto mt-2 max-w-sm text-neutral-600">حاول مرة ثانية بعد لحظات، أو تواصل معنا من موقع NX Solutions.</p>
        <button type="button" onClick={reset} className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[#1e3a5f] px-6 font-bold text-white hover:brightness-110">
          إعادة المحاولة
        </button>
      </div>
    </main>
  );
}
