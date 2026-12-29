import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck, AlertTriangle } from "lucide-react";
import { confirmSubscription } from "@/lib/services/subscribers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "تأكيد الاشتراك" };

/** Double opt-in confirmation landing: the emailed link lands here
 *  (?token=…), confirms server-side, and shows a clear result. */
export default async function SubscribeConfirmPage({
  searchParams,
}: {
  searchParams: { token?: string };
}) {
  const res = await confirmSubscription(searchParams.token ?? "").catch(
    () => ({ ok: false as const, error: "تعذّر تأكيد الاشتراك — حاول مرة ثانية." }),
  );

  return (
    <main dir="rtl" className="min-h-dvh bg-[#f4f7fb] text-neutral-900">
      <div className="mx-auto max-w-xl px-4 py-14 sm:px-5">
        <section className="rounded-3xl border border-neutral-200 bg-white p-7 text-center shadow-[0_12px_40px_-16px_rgba(22,49,79,0.35)]">
          {res.ok ? (
            <div role="status">
              <MailCheck className="mx-auto size-14 text-emerald-600" aria-hidden />
              <h1 className="mt-3 text-2xl font-extrabold text-[#16314f]">تم تأكيد اشتراكك</h1>
              <p className="mx-auto mt-2 max-w-md leading-relaxed text-neutral-600">
                شكراً لك — صرت مشتركاً مؤكداً عند NX Solutions. بنتواصل معك بما ينفعك، وتقدر تلغي بأي وقت.
              </p>
            </div>
          ) : (
            <div role="alert">
              <AlertTriangle className="mx-auto size-14 text-amber-500" aria-hidden />
              <h1 className="mt-3 text-2xl font-extrabold text-[#16314f]">ما تم التأكيد</h1>
              <p className="mx-auto mt-2 max-w-md leading-relaxed text-neutral-600">{res.error}</p>
              <Link href="/subscribe"
                className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#1e3a5f] px-5 font-bold text-white transition hover:brightness-110">
                اشترك من جديد
              </Link>
            </div>
          )}
        </section>
        <p className="mt-6 text-center text-sm text-neutral-500">
          NX Solutions — <span dir="ltr">www.nx.sa</span>
        </p>
      </div>
    </main>
  );
}
