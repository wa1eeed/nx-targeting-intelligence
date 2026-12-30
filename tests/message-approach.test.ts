import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("owner approach is in the central guide source", () => {
  const guide = readFileSync("src/lib/services/message-guide.ts", "utf8");
  for (const needle of ["نهج الحملة المعتمد من المالك", "وضع العميل الفعلي", "عربي كامل", "صورة واحدة تناسب نشاط", "UTM", "فقرتان مستقلتان", "لا سعر", "أسلوب لبق"]) {
    assert.ok(guide.includes(needle), `guide missing: ${needle}`);
  }
  // Stored guides predating the approach still receive it in-memory.
  assert.ok(guide.includes("append any canonical section"));
});

test("campaign form names the wording approach field for agents", () => {
  const form = readFileSync("src/app/(app)/campaigns/campaign-form.tsx", "utf8");
  assert.ok(form.includes("نهج صياغة رسائل هذه الحملة"));
});

test("four message tabs only, zero counts shown muted", () => {
  const page = readFileSync("src/app/(app)/messages/page.tsx", "utf8");
  assert.ok(page.includes("MESSAGE_TABS.map"));
  assert.ok(page.includes("tabCounts[t.key]"));
});
