import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const analytics = read("src/app/(app)/insights/analytics-section.tsx");
const funnel = read("src/app/(app)/insights/funnel-section.tsx");
const revenue = read("src/app/(app)/insights/revenue-section.tsx");
const page = read("src/app/(app)/insights/page.tsx");

describe("insights redesign (owner 2027-01-01, same elements)", () => {
  it("keeps header, tabs and redirect targets", () => {
    expect(page).toContain("الأرقام والنتائج");
    expect(page).toContain("وش صار، ووش الخطوة الجاية.");
    for (const t of ["الأداء", "الفرص حسب المرحلة", "الفلوس والصفقات"]) expect(page).toContain(t);
    expect(read("src/app/(app)/analytics/page.tsx")).toContain('redirect("/insights?tab=performance")');
    expect(read("src/app/(app)/funnel/page.tsx")).toContain('redirect("/insights?tab=funnel")');
  });
  it("performance: same counters, segments, chart, campaign table and empty state", () => {
    for (const t of ["اللي يحكم على الحملات", "قياس الفتح مشكوك", "رسائل طلعت (شاملة المرتدة)",
      "اجتماعات لكل 100 طلعت", "حسب النشاط", "حسب المدينة", "حسب نوع البريد",
      "مقارنة الصيغة بتاريخ الإرسال", "النشاط · آخر 30 يوماً", "أرقام كل حملة",
      "قيمة تقديرية (أغلبها غير مدخلة)", "لا حملات بعد", "TrendChart", "/campaigns/${c.id}"])
      expect(analytics).toContain(t);
  });
  it("funnel: same stats, stages, bottleneck, aging and loss sections", () => {
    for (const t of ["قيمة الصفقات اللي كسبناها", "أرقام متقدمة للترتيب", "القيمة المرجحة مخفية",
      "كمل من اللي قبلها", "أقل مرحلة تكمل بعدها الفرص", "فرص خسرناها", "عمر الفرص المفتوحة",
      "كم تقعد الفرصة في كل مرحلة؟", "ليش خسرنا؟", 'href="/targeting"'])
      expect(funnel).toContain(t);
  });
  it("revenue: same stats, export, trend, composition, campaigns, wins, empty state", () => {
    for (const t of ["ما سجلت أي صفقة للحين", "قيمة العقود بالسنة (مو فلوس انقبضت)", "الدخل الشهري الثابت",
      "نزل الصفقات ملف CSV", "الصفقات كل شهر", "من وين تجي الفلوس", "الصفقات حسب الحملة", "آخر الصفقات"])
      expect(revenue).toContain(t);
  });
  it("applies #94-#96 design language: rounded-[22px] cards and teal gradients", () => {
    for (const s of [analytics, funnel, revenue]) {
      expect(s).toContain("rounded-[22px]");
      expect(s).toContain("from-[#0aa6a6] to-[#046077]");
    }
  });
});
