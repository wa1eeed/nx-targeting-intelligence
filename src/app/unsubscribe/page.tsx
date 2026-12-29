import { prisma } from "@/lib/prisma";
import { verifyUnsubscribe } from "@/lib/unsubscribe";
import { confirmUnsubscribeAction, undoUnsubscribeAction } from "./actions";
import { NxLogo } from "@/components/nx-logo";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "إلغاء الاشتراك | NX Solutions" }, robots: { index: false, follow: false } };

/** Public trust page: forced light, real NX logo, plain scope + undo. */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: { e?: string; t?: string; done?: string; undone?: string };
}) {
  const email = (searchParams.e || "").trim().toLowerCase();
  const token = searchParams.t || "";
  const valid = verifyUnsubscribe(email, token);
  const already = valid ? !!(await prisma.suppression.findUnique({ where: { email } }).catch(() => null)) : false;
  const done = searchParams.done === "1" || already;
  const undone = searchParams.undone === "1" && !already;

  return (
    <div dir="rtl" className="grid min-h-[100dvh] place-items-center bg-[#f4f6f9] px-4 py-10 text-neutral-900">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-pop sm:p-8">
        <NxLogo className="mx-auto mb-4 h-14 w-auto" />

        {!valid ? (
          <>
            <h1 className="text-xl font-extrabold">رابط غير صالح</h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              رابط إلغاء الاشتراك غير صحيح أو منتهٍ. إن كنت لا ترغب باستقبال رسائلنا، ردّ على أي رسالة منا بطلب الإيقاف
              أو تواصل معنا من <a href="https://nx.sa" className="font-semibold text-[#1d4470] underline">موقع NX Solutions</a> وسنوقفها فوراً.
            </p>
          </>
        ) : undone ? (
          <>
            <h1 className="text-xl font-extrabold text-emerald-700">رجع اشتراكك</h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              أُلغي إيقاف الرسائل عن <span dir="ltr" className="font-medium text-neutral-900">{email}</span>. تقدر تلغي من جديد من رابط أي رسالة قادمة.
            </p>
          </>
        ) : done ? (
          <>
            <h1 className="text-xl font-extrabold text-emerald-700">تم إلغاء اشتراكك</h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              لن تصلك رسائل تسويقية أخرى من NX Solutions على <span dir="ltr" className="font-medium text-neutral-900">{email}</span>.
              هذا الإيقاف يخص رسائلنا التسويقية فقط، ولا يلغي أي تعامل أو عقد قائم بيننا.
            </p>
            <form action={undoUnsubscribeAction} className="mt-5">
              <input type="hidden" name="e" value={email} />
              <input type="hidden" name="t" value={token} />
              <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-[10px] border border-neutral-300 px-4 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-50">
                تراجع — أبغى الرسائل ترجع
              </button>
            </form>
            <p className="mt-3 text-xs text-neutral-500">
              سؤال؟ تواصل معنا من <a href="https://nx.sa" className="font-semibold text-[#1d4470] underline">nx.sa</a>
            </p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-extrabold">إلغاء الاشتراك</h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              هل تريد إيقاف رسائل NX Solutions التسويقية على <span dir="ltr" className="font-medium text-neutral-900">{email}</span>؟
              يتوقف التسويق فقط — أي تعامل أو عقد قائم ما يتأثر، وتقدر تتراجع بعدها من نفس الصفحة.
            </p>
            <form action={confirmUnsubscribeAction} className="mt-5">
              <input type="hidden" name="e" value={email} />
              <input type="hidden" name="t" value={token} />
              <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-[10px] bg-[#1d4470] px-4 text-sm font-semibold text-white transition hover:brightness-110">
                نعم، أوقف الرسائل التسويقية
              </button>
            </form>
            <p className="mt-3 text-xs text-neutral-500">وصلت هنا بالخطأ؟ تجاهل الصفحة وما يتغير شيء.</p>
          </>
        )}
      </div>
    </div>
  );
}
