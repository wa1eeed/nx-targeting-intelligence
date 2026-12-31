import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TASK_LANES, taskLaneCounts, tasksNeedingAction } from "../src/lib/task-lanes";

const counts = { Pending: 58, Running: 2, Failed: 3, Completed: 40, Cancelled: 5 };

test("tab counts are mutually exclusive and reconcile with الكل", () => {
  const lanes = taskLaneCounts(counts);
  assert.equal(lanes.pending, 58);
  assert.equal(lanes.running, 2);
  assert.equal(lanes.failed, 3);
  assert.equal(lanes.done, 45);
  assert.equal(lanes.all, 108);
  assert.equal(lanes.pending + lanes.running + lanes.failed + lanes.done, lanes.all);
});

test("sidebar badge = pending + failed only", () => {
  assert.equal(tasksNeedingAction(counts), 61);
  assert.equal(tasksNeedingAction({}), 0);
});

test("page tabs and nav badge share the one definition", () => {
  const page = readFileSync("src/app/(app)/tasks/page.tsx", "utf8");
  const stats = readFileSync("src/lib/services/stats.ts", "utf8");
  assert.match(page, /TASK_LANES/);
  assert.match(page, /taskLaneCounts\(health\.counts\)/);
  assert.match(page, /مهمة/); // count circle aria-label
  assert.match(stats, /TASK_NEEDS_ACTION_STATUSES/);
  assert.match(stats, /"\/tasks": tasksNeedingAction/);
  assert.equal(TASK_LANES.length, 5);
});

test("followups tabs carry reconciled counts; tasks renamed and moved", () => {
  const followups = readFileSync("src/app/(app)/followups/page.tsx", "utf8");
  assert.match(followups, /label: "كل اللي بيطلع", count: queueCount/);
  assert.match(followups, /label: "إعادة الاستهداف", count: retargetCount/);
  assert.match(followups, /label: "المواعيد", count: scheduleDue/);
  const nav = readFileSync("src/components/nav-items.ts", "utf8");
  const followupsIdx = nav.indexOf('href: "/followups"');
  const tasksIdx = nav.indexOf('href: "/tasks"');
  const opportunitiesIdx = nav.indexOf('href: "/opportunities"');
  assert.ok(followupsIdx < tasksIdx && tasksIdx < opportunitiesIdx);
  assert.match(nav, /href: "\/tasks", group: "شغل اليوم", label: "قائمة المهام"/);
  const page = readFileSync("src/app/(app)/tasks/page.tsx", "utf8");
  assert.match(page, /title="قائمة المهام"/);
});

test("metric dictionary speaks plain Saudi with period tags and examples", async () => {
  const { METRIC_DICTIONARY } = await import("../src/lib/metrics");
  const joined = METRIC_DICTIONARY.map((m) => `${m.label} ${m.definition} ${m.scope}`).join("\n");
  assert.doesNotMatch(joined, /pipeline|مؤهلة نشطة|بنعتمد من|الحالة الحالية|كل الوقت|حتى الآن|Claude/);
  for (const m of METRIC_DICTIONARY) {
    assert.match(m.definition, /مثال:/, m.key);
    assert.match(m.scope, /^(وضع الفرص الحين|الوضع الحين|من أول ما بديت|لين اليوم)/, m.key);
  }
  const comp = readFileSync("src/components/metric-dictionary.tsx", "utf8");
  assert.match(comp, /وش يعني كل رقم؟/);
  assert.match(comp, /الفترة: \{m\.scope\}/);
});

test("tiktok deleted from UI; landing builder tracking copy/open", async () => {
  const nav = readFileSync("src/components/nav-items.ts", "utf8");
  assert.doesNotMatch(nav, /TikTok|\/social/);
  const social = readFileSync("src/app/(app)/social/page.tsx", "utf8");
  assert.match(social, /redirect\("\/"\)/);
  const { trackedLandingUrl, renderSectionsHtml } = await import("../src/lib/landing-sections");
  const url = trackedLandingUrl("https://example.com", "offer", "camp1");
  assert.match(url, /utm_source=isales/);
  assert.match(url, /utm_campaign=camp1/);
  assert.match(url, /utm_content=offer/);
  const html = renderSectionsHtml({ heroTitle: "عنوان", heroSub: "شرح", features: ["ميزة"], ctaText: "ابدأ", ctaUrl: "", showForm: true }, "offer");
  assert.match(html, /\/api\/landing\/click\?slug=offer/);
  const page = readFileSync("src/app/(app)/landing-pages/page.tsx", "utf8");
  assert.match(page, /افتح في نافذة جديدة/);
  assert.match(page, /زيارة · .* نقرة زر · .* إرسال نموذج/);
  const actions = readFileSync("src/app/(app)/landing-pages/landing-row-actions.tsx", "utf8");
  assert.match(actions, /نسخ رابط التتبع/);
  assert.match(actions, /حرّر الأقسام/);
});
