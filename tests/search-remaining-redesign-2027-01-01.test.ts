import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const search = read("src/app/(app)/search/page.tsx");

describe("search + remaining redesign (owner 2027-01-01, same elements)", () => {
  it("keeps search form, states and all 7 groups", () => {
    for (const t of ["ابحث في كل شيء", "ابحث بالاسم أو النطاق أو البريد أو الجوال أو الاحتياج…",
      "تعذّر تنفيذ البحث الآن", "اكتب حرفين على الأقل", "ما لقينا شيء",
      "العملاء المحتملون", "الفرص", "الحملات", "الرسائل", "صفحات العرض", "المهام",
      "أقسام الإعدادات", "أول 25 نتيجة — ضيّق كلمة البحث", "unifiedSearch(q, 25)"])
      expect(search).toContain(t);
  });
  it("applies rounded-[22px] cards and teal gradient panel, frameless icons", () => {
    expect(search).toContain("rounded-[22px]");
    expect(search).toContain("from-[#046077]/[0.06]");
    expect(search).not.toContain("bg-accent text-primary");
  });
  it("remaining pages stay pure redirects to the same targets", () => {
    expect(read("src/app/(app)/retarget/page.tsx")).toContain('redirect("/followups?tab=retarget")');
    expect(read("src/app/(app)/social/page.tsx")).toContain('redirect("/")');
    expect(read("src/app/(app)/messages/threads/page.tsx")).toContain('redirect("/inbox")');
  });
});
