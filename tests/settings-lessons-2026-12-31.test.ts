import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeLessons, approvedLessons, pendingLessonCount } from "../src/lib/lessons";

describe("lessons approval gating (settings audit 2026-12-31)", () => {
  it("legacy AI-written lessons without source/status are pending, never applied", () => {
    const legacy = [{ note: "درس عام", context: null, at: "2026-12-29T00:00:00Z" }];
    assert.equal(normalizeLessons(legacy)[0].status, "pending");
    assert.equal(approvedLessons(legacy).length, 0);
    assert.equal(pendingLessonCount(legacy), 1);
  });

  it("only owner-approved lessons reach the workspace context", () => {
    const rows = [
      { note: "معتمد", status: "approved", source: "رد عميل محتمل 30 ديسمبر", confidence: 80 },
      { note: "مقترح", status: "pending", source: "نقر" },
      { note: "مرفوض", status: "rejected" },
    ];
    assert.deepEqual(approvedLessons(rows).map((l) => l.note), ["معتمد"]);
    assert.equal(pendingLessonCount(rows), 1);
  });

  it("settings copy is generic: no NX-specific section, no duplicate inner tabs", () => {
    const page = readFileSync("src/app/(app)/settings/page.tsx", "utf8");
    const form = readFileSync("src/app/(app)/settings/settings-form.tsx", "utf8");
    assert.ok(!page.includes("وش تبيع NX"));
    assert.ok(page.includes("وش نبيع ولمن"));
    assert.ok(page.includes("تعليمات واردة")); // own inbox page, settings link only (owner 2027-01-01)
    assert.ok(!page.includes("قوالب الرسائل والدروس"));
    assert.ok(!form.includes("const TABS"), "inner duplicate tabs removed");
    assert.ok(!form.includes("خدماتنا ومنتجاتنا"), "offer catalog deleted from settings (owner 2026-12-31)");
  });
});
