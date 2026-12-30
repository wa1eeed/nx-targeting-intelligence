import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classifyQueueLane, approvedOverflowState, queueLaneLabel, draftNeedsOwnerApproval,
} from "../src/lib/services/campaign-gates";

// Owner 2026-12-30/31: 36 AI-approved messages were reverted to Draft to
// enforce the 80/day cap and landed in «يحتاج اعتمادك». Approved overflow
// stays Approved in «معتمدة، بتطلع لحالها» with an honest tag; AI-mode
// drafts are never presented as needing the owner.

const NOW = new Date("2026-12-31T05:00:00Z"); // 08:00 Riyadh
const approved = (approvedAt: string) => ({
  status: "Approved", contentGenerated: true, sendHoldReason: null, holdUntil: null, approvedAt,
});
const cap = (over: Record<string, unknown> = {}) => ({
  sentTodayGlobal: 80, globalDailyLimit: 80,
  sentTodayCampaign: 80, campaignDailyLimit: 100,
  queuePosition: 0, windowStart: "07:00", windowEnd: "15:00",
  ...over,
});

test("approved + daily cap reached -> ready lane, overflow tag for tomorrow", () => {
  const m = approved("2026-12-31T04:00:00Z");
  assert.equal(classifyQueueLane(m, NOW), "ready");
  const s = approvedOverflowState(m, cap(), NOW);
  assert.equal(s?.label, "فائض حد اليوم، بتطلع بكرة");
  assert.equal(s?.due, "tomorrow");
  assert.equal(s?.scheduledLabel, "مجدولة بكرة 07:00–15:00");
});

test("queue beyond today's remaining capacity -> overflow tomorrow, oldest first", () => {
  // 2 slots left today: positions 0,1 go today, position 2 is overflow.
  const c = cap({ sentTodayGlobal: 78, sentTodayCampaign: 78 });
  assert.equal(approvedOverflowState(approved("2026-12-31T04:00:00Z"), { ...c, queuePosition: 0 }, NOW), null);
  assert.equal(approvedOverflowState(approved("2026-12-31T04:00:00Z"), { ...c, queuePosition: 1 }, NOW), null);
  const third = approvedOverflowState(approved("2026-12-31T04:00:00Z"), { ...c, queuePosition: 2 }, NOW);
  assert.equal(third?.due, "tomorrow");
  assert.equal(third?.label, "فائض حد اليوم، بتطلع بكرة");
});

test("carried over from yesterday and due today -> فائض أمس، مجدولة اليوم", () => {
  const m = approved("2026-12-30T10:00:00Z"); // approved yesterday Riyadh
  const s = approvedOverflowState(m, cap({ sentTodayGlobal: 10, sentTodayCampaign: 10 }), NOW);
  assert.equal(s?.label, "فائض أمس، مجدولة اليوم");
  assert.equal(s?.due, "today");
  assert.equal(s?.scheduledLabel, "مجدولة اليوم 07:00–15:00");
  // Same message, cap already full today: tomorrow tag wins.
  const full = approvedOverflowState(m, cap(), NOW);
  assert.equal(full?.label, "فائض حد اليوم، بتطلع بكرة");
});

test("normal approved today within capacity -> no tag; held/ungenerated/draft unchanged", () => {
  assert.equal(approvedOverflowState(approved("2026-12-31T04:00:00Z"), cap({ sentTodayGlobal: 10, sentTodayCampaign: 10 }), NOW), null);
  const held = { ...approved("2026-12-30T10:00:00Z"), sendHoldReason: "human_review_overdue" };
  assert.equal(classifyQueueLane(held, NOW), "held");
  assert.equal(approvedOverflowState(held, cap(), NOW), null);
  const ungenerated = { ...approved("2026-12-30T10:00:00Z"), contentGenerated: false };
  assert.equal(classifyQueueLane(ungenerated, NOW), "ungenerated");
  assert.equal(approvedOverflowState(ungenerated, cap(), NOW), null);
  const closing = { status: "Draft", contentGenerated: true, sendHoldReason: "closing_held", holdUntil: "2027-01-03T04:00:00Z", approvedAt: null };
  assert.equal(classifyQueueLane(closing, NOW), "scheduled_later");
  assert.equal(approvedOverflowState(closing, cap(), NOW), null);
});

test("awaiting label is honest by campaign mode", () => {
  assert.equal(queueLaneLabel("awaiting", "RestrictedAutoSend").label, "جاهزة للاعتماد الآلي");
  assert.match(queueLaneLabel("awaiting", "RestrictedAutoSend").hint, /ما تحتاج اعتمادك/);
  assert.equal(queueLaneLabel("awaiting", "ManualApproval").label, "يحتاج اعتمادك");
  assert.equal(queueLaneLabel("awaiting", null).label, "يحتاج اعتمادك");
  assert.equal(queueLaneLabel("ready", "RestrictedAutoSend").label, "معتمدة، بتطلع لحالها");
  assert.equal(draftNeedsOwnerApproval("RestrictedAutoSend"), false);
  assert.equal(draftNeedsOwnerApproval("ManualApproval"), true);
  assert.equal(draftNeedsOwnerApproval(null), true);
});

test("dispatcher sends oldest approved first (overflow before new messages)", async () => {
  const fs = await import("node:fs");
  const journey = fs.readFileSync(new URL("../src/lib/services/journey.ts", import.meta.url), "utf8");
  assert.match(journey, /dispatchApprovedQueue[\s\S]*?orderBy: \{ approvedAt: "asc" \}/);
  // Overflow needs no re-approval: approval stamp is only set on approve,
  // and the daily-cap guard is date-based (resets with the Riyadh day).
  const emails = fs.readFileSync(new URL("../src/lib/services/emails.ts", import.meta.url), "utf8");
  assert.match(emails, /global_daily_limit_reached/);
  assert.match(emails, /riyadhDayStartUtc/);
});
