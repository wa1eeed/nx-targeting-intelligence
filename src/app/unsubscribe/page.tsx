import { prisma } from "@/lib/prisma";
import { verifyUnsubscribe } from "@/lib/unsubscribe";
import { confirmUnsubscribeAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "إلغاء الاشتراك" };

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: { e?: string; t?: string; done?: string };
}) {
  const email = (searchParams.e || "").trim().toLowerCase();
  const token = searchParams.t || "";
  const valid = verifyUnsubscribe(email, token);
  const already = valid ? !!(await prisma.suppression.findUnique({ where: { email } }).catch(() => null)) : false;
  const done = searchParams.done === "1" || already;

  return (
    <div dir="rtl" className="min-h-[100dvh] grid place-items-center bg-background px-4 py-10 font-[Tajawal,sans-serif]">
      <div className="w-full max-w-md rounded-3xl border border-border/70 bg-card p-6 sm:p-8 text-center shadow-pop">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl grad-bg text-white shadow-card ring-1 ring-white/15">
          <span className="text-2xl font-extrabold">NX</span>
        </div>

        {!valid ? (
          <>
            <h1 className="text-lg font-bold">رابط غير صالح</h1>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              رابط إلغاء الاشتراك غير صحيح أو منتهٍ. إن كنت لا ترغب باستقبال رسائلنا، تجاهل رسائلنا أو ردّ علينا بطلب الإيقاف.
            </p>
          </>
        ) : done ? (
          <>
            <h1 className="text-lg font-bold text-emerald-600 dark:text-emerald-400">تم إلغاء اشتراكك</h1>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              لن تصلك رسائل أخرى من NX Solutions على <span dir="ltr" className="font-medium text-foreground">{email}</span>.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-lg font-bold">إلغاء الاشتراك</h1>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              هل تريد إيقاف استقبال رسائل NX Solutions على <span dir="ltr" className="font-medium text-foreground">{email}</span>؟
            </p>
            <form action={confirmUnsubscribeAction} className="mt-5">
              <input type="hidden" name="e" value={email} />
              <input type="hidden" name="t" value={token} />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-xl bg-destructive px-4 py-3 text-sm font-semibold text-white transition-all hover:brightness-110 active:scale-[0.98]"
              >
                نعم، ألغِ اشتراكي
              </button>
            </form>
            <p className="mt-3 text-[11px] text-muted-foreground">يمكنك تجاهل هذه الصفحة إن وصلتها بالخطأ.</p>
          </>
        )}
      </div>
    </div>
  );
}
