import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildHomeDecisions, homeDecisionTotal, campaignStateLabel } from "../src/lib/home-summary";

test("home decisions: all six summaries always visible, urgent non-zero first", () => {
  const d = buildHomeDecisions({
    openReplies: 2, pendingInstructions: 3, messagesNeedingDecision: 0,
    tasksFailed: 1, tasksPending: 170, followupsDue: 0,
  });
  assert.equal(d.length, 6);
  assert.equal(d[0].key, "replies");
  assert.equal(d[1].key, "tasksFailed");
  assert.equal(homeDecisionTotal(d), 176);
  // Zero summaries remain (seen, not guessed) with their decision links.
  const zero = d.find((x) => x.key === "messages");
  assert.equal(zero?.count, 0);
  assert.match(zero?.href ?? "", /tab=decision/);
  assert.equal(d.find((x) => x.key === "instructions")?.href, "/instructions");
  assert.equal(d.find((x) => x.key === "replies")?.href, "/inbox?state=open");
});

test("campaign state label is honest about stopped/paused", () => {
  assert.equal(campaignStateLabel({ status: "Active", sendingPaused: false }).label, "نشطة وترسل");
  assert.equal(campaignStateLabel({ status: "Active", sendingPaused: true }).label, "نشطة لكن الإرسال موقف");
  assert.equal(campaignStateLabel({ status: "Paused", sendingPaused: false }).label, "موقوفة");
  assert.equal(campaignStateLabel({ status: "Draft", sendingPaused: false }).label, "مسودة ما انطلقت");
});

test("home page: decision summaries first, no fake pipeline value headline", () => {
  const page = readFileSync("src/app/(app)/page.tsx", "utf8");
  assert.match(page, /وش يحتاج اعتمادك/);
  assert.match(page, /صحة الإرسال والقياس/);
  assert.match(page, /مؤشرات الجدوى/);
  assert.match(page, /اللي بيطلع بعد شوي/);
  assert.match(page, /آخر نشاط/);
  assert.doesNotMatch(page, /قيمة الفرص المفتوحة|pipelineValue/);
  const svc = readFileSync("src/lib/services/home-summary.ts", "utf8");
  // One definition each: nav badges, bounce guard, campaign KPIs, live queue.
  assert.match(svc, /getNavBadges/);
  assert.match(svc, /getBounceGuardState/);
  assert.match(svc, /getCampaignKpis/);
  assert.match(svc, /getLiveStatus/);
});
