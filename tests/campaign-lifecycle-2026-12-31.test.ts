import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CAMPAIGN_DELETED_REASON, hardDeleteBlock, mergeSourceCampaignNames, retargetWarning,
} from "../src/lib/services/campaign-lifecycle";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("hard delete blocked by replies or meetings, allowed otherwise", () => {
  assert.match(hardDeleteBlock(3, 0)!, /رد/);
  assert.match(hardDeleteBlock(0, 1)!, /اجتماع/);
  assert.equal(hardDeleteBlock(0, 0), null);
});

test("provenance snapshot merges without duplicates", () => {
  assert.deepEqual(mergeSourceCampaignNames(["أ"], "ب"), ["أ", "ب"]);
  assert.deepEqual(mergeSourceCampaignNames(["أ"], "أ"), ["أ"]);
  assert.deepEqual(mergeSourceCampaignNames(null, "أ"), ["أ"]);
});

test("retarget warning: never contacted, in cooldown, and old contact", () => {
  const now = new Date("2026-12-31T00:00:00Z");
  assert.equal(retargetWarning(null, [], now).contactedBefore, false);
  const recent = retargetWarning("2026-12-25T00:00:00Z", ["حملة المقاولين"], now);
  assert.equal(recent.inCooldown, true);
  assert.match(recent.message!, /حملة المقاولين/);
  const old = retargetWarning("2026-10-01T00:00:00Z", [], now);
  assert.equal(old.contactedBefore, true);
  assert.equal(old.inCooldown, false);
});

test("delete wizard defaults preserve history and never touch suppression", () => {
  const src = read("src/lib/services/campaign-lifecycle.ts");
  assert.match(src, /status: "Cancelled"/); // pending cancelled, not orphaned
  assert.match(src, /archivedReason: CAMPAIGN_DELETED_REASON/);
  assert.equal(CAMPAIGN_DELETED_REASON, "انحذفت الحملة");
  assert.match(src, /campaignNameSnapshot: name/);
  assert.match(src, /sourceCampaignNames: mergeSourceCampaignNames/);
  assert.match(src, /lastContactedAt/);
  assert.doesNotMatch(src, /prisma\.suppression|tx\.suppression/);
  // hard delete only behind explicit options + block check
  assert.match(src, /hard_delete_blocked/);
});

test("archive is default lifecycle and reversible to Paused", () => {
  const src = read("src/lib/services/campaign-lifecycle.ts");
  assert.match(src, /status: "Archived", archivedAt/);
  assert.match(src, /status: "Paused", archivedAt: null/);
  const list = read("src/lib/services/campaigns.ts");
  assert.match(list, /status: \{ not: "Archived" \}/);
});

test("wizard UI shows exact counts and opt-in checkboxes", () => {
  const ui = read("src/app/(app)/campaigns/campaign-actions.tsx");
  for (const label of ["أرشفة الحملة", "عملاء محتملون مرتبطون", "ما انراسلت أبداً", "رسائل معلقة بتنلغي",
    "قائمة المنع ما تنلمس", "hardDeleteOpportunities", "hardDeleteCompanies"]) {
    assert.ok(ui.includes(label), label);
  }
});

test("companies filters and opportunities archived toggle exist", () => {
  const companies = read("src/lib/services/companies.ts");
  assert.match(companies, /sourceCampaignName/);
  assert.match(companies, /contacted === "yes"/);
  assert.match(companies, /hasOpportunity/);
  assert.match(companies, /neverContacted: activeCount - contactedCount/);
  const opps = read("src/lib/services/opportunities.ts");
  assert.match(opps, /archivedAt: null/);
  const page = read("src/app/(app)/opportunities/page.tsx");
  assert.ok(page.includes("أظهر المؤرشفة والمغلقة"));
  const targeting = read("src/app/(app)/targeting/page.tsx");
  for (const label of ["كل حملات المصدر", "انراسلت قبل", "ما انراسلت أبداً", "عندها فرصة"]) {
    assert.ok(targeting.includes(label), label);
  }
});
