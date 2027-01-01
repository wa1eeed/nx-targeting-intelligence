import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("pending تعليمات معتمدة surface in nav badge + home decisions", () => {
  const stats = readFileSync("src/lib/services/stats.ts", "utf8");
  assert.match(stats, /"\/instructions": pendingLessons/);
  assert.match(stats, /getPendingLessonsCount/);
  const home = readFileSync("src/app/(app)/page.tsx", "utf8");
  assert.match(home, /تعليمة مقترحة تنتظر اعتمادك/);
  assert.match(home, /href: "\/instructions"/);
});
