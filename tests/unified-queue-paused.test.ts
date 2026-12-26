import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner screenshot 2026-12-26: paused insurance steps sat at the top of the
// unified queue with «الموعد الفعلي الأحد 09:00», reading as if they would
// send Sunday. The unified queue is an execution queue — frozen work has no
// send date until resume reschedules it from the resume moment.
test("unified queue excludes paused/stopped campaigns entirely", () => {
  const svc = read("src/lib/services/unified-queue.ts");
  // Journey steps: filtered by executable campaign ids AND opportunity campaign
  assert.match(svc, /activeCampaignIds\.has\(a\.campaignId\)/);
  assert.match(svc, /isSendingBlocked\(opp\.campaign\)/);
  // Approved + retries: campaign status fetched and blocked campaigns skipped
  assert.match(svc, /campaign: \{ select: \{ name: true, status: true, sendingPaused: true \} \}/);
  assert.ok((svc.match(/isSendingBlocked\(m\.campaign\)/g) ?? []).length >= 2);
  // No planned date is ever computed for a paused row (no paused branch left)
  assert.doesNotMatch(svc, /holdReasonAr\("campaign_paused"\)/);
});

test("unified queue badge count uses the same paused exclusion", () => {
  const svc = read("src/lib/services/unified-queue.ts");
  const count = svc.slice(svc.indexOf("countUnifiedQueue"));
  assert.match(count, /status: "Active", sendingPaused: false/);
  assert.match(count, /executableCampaign/);
  assert.match(count, /orphanBlocked/);
});

test("queue UI says frozen steps have no send date until resume", () => {
  const ui = read("src/components/outreach/unified-queue.tsx");
  assert.match(ui, /خطوات الحملات الموقوفة لا تظهر هنا: مجمّدة بلا موعد حتى الاستئناف/);
  assert.match(ui, /تُعاد جدولتها من لحظة الاستئناف/);
});

test("send engine still refuses paused campaigns at send time", () => {
  const journey = read("src/lib/services/journey.ts");
  assert.match(journey, /isCampaignSendingPaused\(opp\.campaign\)\) return \{ ok: false, skipped: true \}/);
  const emails = read("src/lib/services/emails.ts");
  assert.match(emails, /reasons\.push\("campaign_paused"\)/);
});

test("frozen counter opens paused work with no date and no actions", () => {
  const svc = read("src/lib/services/unified-queue.ts");
  assert.match(svc, /export async function getFrozenQueue/);
  assert.match(svc, /isSendingBlocked\(campaign\)/);
  const ui = read("src/components/outreach/unified-queue.tsx");
  assert.match(ui, /مجمّدة: \{frozen\.length\}/);
  assert.match(ui, /<details/);
  assert.match(ui, /واقفة لين تشغل الحملة/);
  assert.match(ui, /getFrozenQueue\(campaignId\)/);
  // Frozen rows carry no planned date field at all.
  const frozenType = svc.slice(svc.indexOf("FrozenQueueItem"), svc.indexOf("getFrozenQueue"));
  assert.doesNotMatch(frozenType, /plannedAt|dueAt/);
});
