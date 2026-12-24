import { NxLogo } from "@/components/nx-logo";

/** Public 404 for landing URLs: a prospect never lands in the internal app. */
export default function LandingNotFound() {
  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-white px-6 text-center text-neutral-900">
      <div>
        <NxLogo className="mx-auto mb-5 h-14 w-auto" />
        <h1 className="text-2xl font-extrabold">هذه الصفحة غير موجودة</h1>
        <p className="mx-auto mt-2 max-w-sm text-neutral-600">قد يكون الرابط قديماً أو الصفحة أُوقفت. تفضّل بزيارة موقع NX Solutions.</p>
        <a href="https://nx.sa" className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[#1e3a5f] px-6 font-bold text-white hover:brightness-110">
          موقع NX Solutions
        </a>
      </div>
    </main>
  );
}
