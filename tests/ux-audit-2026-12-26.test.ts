import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectActivityImages } from "../src/lib/activity-images";
import { weeklyWindow, ratePct } from "../src/lib/weekly-result";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("weekly result card: decision first, outcomes right after on dashboard", () => {
  const page = read("src/app/(app)/page.tsx");
  assert.match(page, /آخر 7 أيام/);
  assert.match(page, /ردود مهتمة/);
  assert.ok(page.indexOf('aria-label="وش يحتاج اعتمادك"') < page.indexOf('aria-label="مؤشرات الجدوى"'));
  const stats = read("src/lib/services/stats.ts");
  assert.match(stats, /getWeeklyResult/);
  assert.match(stats, /_classification.*interested/);
  assert.equal(ratePct(1, 4), 25);
  assert.equal(weeklyWindow(new Date("2026-12-26T00:00:00Z")).from.toISOString(), "2026-12-19T00:00:00.000Z");
});

test("activity image library dedupes and counts uses", () => {
  const imgs = collectActivityImages([
    { media: [{ type: "image", url: "https://x/a.webp", caption: "إنشاءات" }] },
    { media: [{ type: "image", url: "https://x/a.webp", caption: "إنشاءات" }, { type: "video", url: "https://x/v.mp4" }] },
    { media: "bad" },
  ]);
  assert.deepEqual(imgs, [{ url: "https://x/a.webp", caption: "إنشاءات", uses: 2, sentUses: 0, draftUses: 2 }]);
  assert.match(read("src/app/(app)/settings/page.tsx"), /صور الأنشطة اللي اعتمدتها/);
});

test("daily nav is six doors; occasional surfaces behind more", () => {
  const nav = read("src/components/nav-items.ts");
  assert.equal((nav.match(/primary: true/g) ?? []).length, 8); // 7 daily (followups promoted 2026-12-27) + settings
  assert.doesNotMatch(nav, /\/social|TikTok/); // deleted 2026-12-31
  assert.match(nav, /"\/landing-pages".*primary: false/);
});

test("CI builds and tests before merge", () => {
  const ci = read(".github/workflows/ci.yml");
  assert.match(ci, /tsx --test/);
  assert.match(ci, /typecheck/);
  assert.match(ci, /next build/);
});

test("counter scope fixes: global links, held excluded, bell total, schedule split", () => {
  // Home decision links live in home-summary since the 2027-01-01 redesign.
  assert.match(read("src/lib/home-summary.ts"), /campaignId=__all__/);
  const uq = read("src/lib/services/unified-queue.ts");
  assert.ok((uq.match(/sendHoldReason: null/g) ?? []).length >= 2); // queue + count (+ frozen counter)
  assert.match(read("src/lib/services/notifications.ts"), /followupCount \+ scheduledSoon/);
  assert.match(read("src/lib/services/stats.ts"), /dueWhere|scheduledLaterTotal/); // timeline split manual vs automated (2026-12-27)
  assert.match(read("src/lib/services/stats.ts"), /decision needed NOW/);
});

test("settings P0: landing guide column, health panel visible, closing copy, MCP guard", () => {
  assert.match(read("prisma/schema.prisma"), /landingGuidelines/);
  const settings = read("src/app/(app)/settings/page.tsx");
  assert.ok(settings.indexOf("<HealthPanel />") < settings.indexOf('id="scheduling"'));
  assert.doesNotMatch(read("src/app/(app)/settings/scheduling-form.tsx"), /باعتماد بشري دائماً/);
  assert.match(read("src/lib/mcp-permissions.ts"), /resendSettings/);
  assert.match(read("src/lib/services/settings.ts"), /MERGE_JSON/);
  assert.match(read("src/lib/services/emails.ts"), /escAttr/);
});
