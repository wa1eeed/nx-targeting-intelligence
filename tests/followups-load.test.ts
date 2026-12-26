import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plannedSendAt, sortUnifiedQueue, SCHEDULING_DEFAULTS } from "../src/lib/services/scheduling";

// 2026-12-25: owner screenshot «تعذّر تحميل المتابعات والجدولة» on the
// sending/scheduled tab after PR #13. Root causes fixed here:
// 1) getJourneyDue surfaced due steps from PAUSED campaigns (44 insurance
//    steps) in queue/retarget with send-now buttons + compute cost.
// 2) countRetargetAttention loaded full email bodies for 300 opps on every
//    /followups load (badge count), even on the queue tab.
// 3) Page awaited counts -> live panel -> tab section sequentially.
// 4) One failing source inside queue/live-status killed its whole section.
// 5) Invalid dates could propagate to Intl formatting and crash render.

test("journey due: only Active, unpaused, followup-enabled campaigns", () => {
  const journey = readFileSync("src/lib/services/journey.ts", "utf8");
  const due = journey.slice(
    journey.indexOf("export async function getJourneyDue"),
    journey.indexOf("export async function getScheduledJourneyActions"),
  );
  assert.match(due, /campaign: \{ status: "Active", sendingPaused: false, followupEnabled: true, mode: \{ not: "ResearchOnly" \} \}/);
  assert.doesNotMatch(due, /campaign: true/);
});

test("retarget badge/section: slim selects, never full email bodies", () => {
  const src = readFileSync("src/app/(app)/followups/retarget-section.tsx", "utf8");
  assert.doesNotMatch(src, /include: \{ emails:/);
  assert.doesNotMatch(src, /include: \{ company: true/);
  assert.match(src, /select: \{ direction: true, status: true, sentAt: true, createdAt: true \}/);
});

test("followups page: counts, live panel and tab load concurrently", () => {
  const page = readFileSync("src/app/(app)/followups/page.tsx", "utf8");
  assert.match(page, /Promise\.all\(\[[\s\S]*safeSection\("حالة الجدولة"/);
  assert.match(page, /\{livePanel\}/);
  assert.match(page, /\{tabSection\}/);
  assert.doesNotMatch(page, /\{await safeSection/);
});

test("queue + live status: every source degrades independently", () => {
  const queue = readFileSync("src/lib/services/unified-queue.ts", "utf8");
  const live = readFileSync("src/lib/services/live-status.ts", "utf8");
  assert.ok((queue.match(/\.catch\(/g) ?? []).length >= 10, "queue sources isolated");
  assert.ok((live.match(/\.catch\(/g) ?? []).length >= 14, "live sources isolated");
  // Approved messages stay visible (27 approved contractors, take 100).
  assert.match(queue, /status: "Approved", contentGenerated: true, sendHoldReason: null/);
  // Paused-campaign steps are excluded from the execution queue entirely
  // (owner 2026-12-26: a planned date for frozen work misleads).
  assert.match(queue, /isSendingBlocked\(opp\.campaign\)/);
  assert.doesNotMatch(queue, /paused: !!paused/);
  const ui = readFileSync("src/components/outreach/unified-queue.tsx", "utf8");
  assert.match(ui, /if \(it\.paused\) return null/);
});

test("plannedSendAt: invalid dates ignored, Sunday opening honoured", () => {
  const eff = { sendDays: SCHEDULING_DEFAULTS.sendDays, windowStart: "09:00", windowEnd: "17:00" };
  // Friday 2026-12-25 12:00 Riyadh (09:00 UTC): next opening Sunday 09:00 Riyadh.
  const fri = new Date("2026-12-25T09:00:00Z");
  const planned = plannedSendAt({ dueAt: "not-a-date", capReadyAt: new Date("invalid"), eff, now: fri });
  assert.ok(Number.isFinite(planned.at.getTime()));
  assert.equal(planned.at.toISOString(), "2026-12-27T06:00:00.000Z"); // Sunday 09:00 Riyadh
});

test("queue order: 27 approved stay visible after held closings", () => {
  const sunday = new Date("2026-12-27T06:00:00Z");
  const items = [
    ...Array.from({ length: 27 }, (_, i) => ({ kind: "approved" as const, plannedAt: sunday, id: `a${i}` })),
    { kind: "held_step" as const, plannedAt: sunday, id: "held-closing" },
  ];
  const sorted = sortUnifiedQueue(items);
  assert.equal(sorted.length, 28);
  assert.equal(sorted[0].id, "held-closing");
  assert.equal(sorted.filter((i) => i.kind === "approved").length, 27);
});

test("approved/retry row: server action passed directly, no inline wrapper", () => {
  const ui = readFileSync("src/components/outreach/unified-queue.tsx", "utf8");
  assert.doesNotMatch(ui, /<form action=\{async/);
  assert.match(ui, /<form action=\{sendEmailFormAction\}>/);
  const actions = readFileSync("src/lib/actions/emails.ts", "utf8");
  assert.match(actions, /export async function sendEmailFormAction\(formData: FormData\): Promise<void>/);
});
