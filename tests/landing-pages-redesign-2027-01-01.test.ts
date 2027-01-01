import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync("src/app/(app)/landing-pages/page.tsx", "utf8");
const actions = readFileSync("src/app/(app)/landing-pages/landing-row-actions.tsx", "utf8");

describe("landing-pages redesign (owner 2027-01-01, same elements)", () => {
  it("keeps header, create form, filters, leads card, empty states, growth section", () => {
    for (const t of ["صفحات العرض", "صفحة عرض جديدة", "إنشاء مسودة", "ابحث بالعنوان أو الرابط…",
      "الكل", "مسودات", "منشورة", "مسح الكل", "ما التقطت عملاء بعد من هذه الصفحة.",
      "ما فيه صفحات عرض بعد", "المشتركون والزيارات والتحويل", "LandingGrowth", "Pagination"])
      expect(page).toContain(t);
  });
  it("keeps card meta, counters and publish blockers", () => {
    for (const t of ["زيارة", "نقرة زر", "إرسال نموذج", "عميل ملتقط", "تحويل",
      "ما تصلح للنشر للحين — شوف السبب تحت", "افتح في نافذة جديدة", "/landing/${p.slug}"])
      expect(page).toContain(t);
  });
  it("keeps every row action, dialog and confirmation", () => {
    for (const t of ["نسخ رابط التتبع", "نُسخ", "حرّر الأقسام", "احفظ الأقسام", "انسخ طلب التصميم",
      "بيانات SEO", "تكرار", "إلغاء النشر", "نعم، انشر", "نعم، احذف", "بوابة النشر ستمنع النشر"])
      expect(actions).toContain(t);
  });
  it("applies rounded-[22px] cards and teal gradient", () => {
    expect(page).toContain("rounded-[22px]");
    expect(page).toContain("from-[#046077] to-[#0b3556]");
    expect(actions).toContain("rounded-[22px]");
  });
});
