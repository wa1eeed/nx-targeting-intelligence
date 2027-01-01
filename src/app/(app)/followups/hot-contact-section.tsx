import Link from "next/link";
import { Flame, PhoneOff, Search, FlaskConical } from "lucide-react";
import { getHotCompanies } from "@/lib/services/growth";

/**
 * Hot companies' contact route (2026-12-29): surfaces contact.missing /
 * needsNumberSearch / nextStepAr from the backend so a hot company with no
 * reachable number reads as «ابحث عن الرقم أولاً» (number_search task in
 * مهام القنوات under «أخرى») instead of a call alert with no number.
 * Test companies are excluded by default; ?showTest=1 is the explicit
 * «عرض بيانات الاختبار» toggle (this page only).
 */
export async function HotContactSection({ showTest }: { showTest: boolean }) {
  const hot = await getHotCompanies(10, { includeTest: showTest }).catch(() => []);
  const needSearch = hot.filter((h) => h.contact.needsNumberSearch);
  const partial = hot.filter((h) => !h.contact.needsNumberSearch && h.contact.missing.length > 0);
  if (!hot.length && !showTest) return null;
  return (
    <section aria-label="طريق التواصل مع الساخنين" className="mb-5 rounded-[22px] border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/30 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-extrabold">
          <Flame className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />
          الساخنون: عندنا رقمهم؟
        </h2>
        <Link
          href={showTest ? "/followups" : "/followups?showTest=1"}
          scroll={false}
          aria-pressed={showTest}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-[16px] px-3.5 text-[13px] font-bold transition-colors ${showTest ? "bg-accent text-primary ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}
        >
          <FlaskConical className="size-4" aria-hidden />
          عرض بيانات الاختبار {showTest ? "(ظاهرة الحين)" : ""}
        </Link>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
        {showTest
          ? "بيانات الاختبار ظاهرة في هذي القائمة بس لأنك فعّلت المفتاح — الإحصائيات والطوابير تبقى بدونها."
          : "بيانات الاختبار مخفية افتراضياً من الساخنين والإحصائيات والطوابير."}
      </p>
      {hot.length === 0 ? (
        <p className="mt-3 rounded-[18px] bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-4 py-4 text-[13px] text-muted-foreground">
          ما فيه عملاء محتملون مهتمون الحين{showTest ? " حتى مع بيانات الاختبار" : ""}. الخطوة التالية: تابع طابور الإرسال تحت — أول نقر أو رد يرفع العميل المحتمل هنا.
        </p>
      ) : needSearch.length === 0 && partial.length === 0 ? (
        <p className="mt-3 rounded-[18px] bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-4 py-4 text-[13px] text-muted-foreground">
          كل الساخنين عندهم هاتف وواتساب موثق — اتصل أو راسل اليوم واعرض مكالمة عرض قصيرة.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {[...needSearch, ...partial].map((h) => (
            <li key={h.opportunityId} className="py-3 first:pt-0 last:pb-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                <Link href={`/companies/${h.companyId}`} className="hover:text-primary hover:underline">{h.companyName}</Link>
                {h.isTest ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-extrabold text-muted-foreground">بيانات اختبار</span> : null}
                {h.contact.needsNumberSearch ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-extrabold text-destructive">
                    <PhoneOff className="size-3" aria-hidden />ما عندنا رقم — بحث عن رقم أولاً
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-extrabold text-amber-800 dark:text-amber-200">
                    الناقص: {h.contact.missing.includes("phone") ? "الهاتف" : "الواتساب"}
                  </span>
                )}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{h.contact.nextStepAr}</p>
              {h.contact.needsNumberSearch ? (
                <Link href="/followups?taskChannel=other" scroll={false} className="mt-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[13px] font-bold text-primary hover:underline">
                  <Search className="size-4" aria-hidden />
                  مهمة «بحث عن رقم» في مهام القنوات بفلترها الخاص
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
