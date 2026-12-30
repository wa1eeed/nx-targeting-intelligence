import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isCampaignStopped,
  assertCampaignNotStopped,
  isPlaceholderBody,
  resolveContentGenerated,
  evaluateSendGate,
  selectResumeQueue,
} from "../src/lib/services/campaign-gates";

test("stop gate: Paused/Archived are stopped, Active/Draft are not", () => {
  assert.equal(isCampaignStopped("Paused"), true);
  assert.equal(isCampaignStopped("Archived"), true);
  assert.equal(isCampaignStopped("Active"), false);
  assert.equal(isCampaignStopped("Draft"), false);
  assert.equal(isCampaignStopped(null), false);
  assert.throws(() => assertCampaignNotStopped("Paused"), /campaign_stopped/);
  assert.doesNotThrow(() => assertCampaignNotStopped("Active"));
});

test("placeholder drafts are detected and never resolve as generated", () => {
  assert.equal(isPlaceholderBody(""), true);
  assert.equal(isPlaceholderBody("   "), true);
  assert.equal(isPlaceholderBody("قالب مؤقت: لا تُرسل بهذا النص، يجب أن يعيد Claude كتابة الرسالة."), true);
  assert.equal(isPlaceholderBody("تحية طيبة، نعرض عليكم نظام تتبع الأسطول…"), false);
  // Even an explicit true cannot bless a placeholder body.
  assert.equal(resolveContentGenerated("لا تُرسل بهذا النص", true), false);
  assert.equal(resolveContentGenerated("نص حقيقي مخصص للشركة", undefined), true);
  assert.equal(resolveContentGenerated("نص حقيقي", false), false);
});

test("send gate: template cannot send even when approved and campaign resumed", () => {
  const r = evaluateSendGate({
    status: "Approved",
    contentGenerated: false,
    campaignStatus: "Active",
    suppressed: false,
  });
  assert.equal(r.ok, false);
  assert.deepEqual(r.reasons, ["content_not_generated"]);
});

test("send gate: stopped campaign, unapproved, and suppressed each block", () => {
  assert.deepEqual(
    evaluateSendGate({ status: "Approved", contentGenerated: true, campaignStatus: "Paused" }).reasons,
    ["campaign_paused"],
  );
  assert.deepEqual(
    evaluateSendGate({ status: "Draft", contentGenerated: true, campaignStatus: "Active" }).reasons,
    ["not_approved"],
  );
  assert.deepEqual(
    evaluateSendGate({ status: "Approved", contentGenerated: true, campaignStatus: "Active", suppressed: true }).reasons,
    ["suppressed"],
  );
  assert.equal(
    evaluateSendGate({ status: "Approved", contentGenerated: true, campaignStatus: "Active" }).ok,
    true,
  );
});

test("resume gate: only generated+approved+not-suppressed, within daily limit", () => {
  const queue = [
    { id: "template", status: "Approved", contentGenerated: false },
    { id: "suppressed", status: "Approved", contentGenerated: true, suppressed: true },
    { id: "draft", status: "Draft", contentGenerated: true },
    { id: "ok1", status: "Approved", contentGenerated: true },
    { id: "ok2", status: "Approved", contentGenerated: true },
    { id: "ok3", status: "Approved", contentGenerated: true },
  ];
  const sel = selectResumeQueue(queue, 2);
  assert.deepEqual(sel.sendable.map((m) => m.id), ["ok1", "ok2"]);
  assert.deepEqual(sel.held, [
    { id: "template", reason: "content_not_generated" },
    { id: "suppressed", reason: "suppressed" },
    { id: "draft", reason: "not_approved" },
    { id: "ok3", reason: "daily_limit" },
  ]);
});

import { evaluateCooldown, isWithinSendWindow, evaluateStepSequencing, selectBulkBatch, shouldApplyDeliveryStatus, planResumeReschedule, isHeld } from "../src/lib/services/campaign-gates";

test("cooldown 48h between sends to same company", () => {
  const sent = new Date("2026-12-24T10:00:00Z");
  assert.equal(evaluateCooldown(sent, new Date("2026-12-25T10:00:00Z")).ok, false);
  assert.equal(evaluateCooldown(sent, new Date("2026-12-26T10:00:01Z")).ok, true);
});
test("send window Asia/Riyadh", () => {
  // 08:00 UTC = 11:00 Riyadh inside 10:00-13:00; 05:00 UTC = 08:00 outside
  assert.equal(isWithinSendWindow("10:00", "13:00", new Date("2026-12-24T08:00:00Z")), true);
  assert.equal(isWithinSendWindow("10:00", "13:00", new Date("2026-12-24T05:00:00Z")), false);
});
test("closing step not due while prior step unsent; due 7d after prior sent", () => {
  const base = { isClosingStep: true, afterDays: 7, initialSentAt: "2026-12-01T00:00:00Z", now: new Date("2026-12-24T00:00:00Z") };
  assert.equal(evaluateStepSequencing({ ...base, hasUnsentPriorStep: true }).due, false);
  assert.equal(evaluateStepSequencing({ ...base, hasUnsentPriorStep: false, priorStepSentAt: "2026-12-20T00:00:00Z" }).due, false);
  assert.equal(evaluateStepSequencing({ ...base, hasUnsentPriorStep: false, priorStepSentAt: "2026-12-16T00:00:00Z" }).due, true);
});
test("bulk: held/closing excluded, one per company", () => {
  const r = selectBulkBatch([
    { id: "a", status: "Approved", contentGenerated: true, companyId: "c1" },
    { id: "b", status: "Draft", contentGenerated: true, companyId: "c1", isClosing: true },
    { id: "c", status: "Draft", contentGenerated: true, companyId: "c2", sendHoldReason: "closing_held" },
    { id: "d", status: "Approved", contentGenerated: true, companyId: "c1" },
  ], 20);
  assert.deepEqual(r.selected.map((x) => x.id), ["a"]);
  assert.equal(r.held.length, 3);
});
test("delivery rank never downgrades; held closing", () => {
  assert.equal(shouldApplyDeliveryStatus("Clicked", "Opened"), false);
  assert.equal(shouldApplyDeliveryStatus("Delivered", "Opened"), true);
  assert.equal(isHeld({ sendHoldReason: "closing_held" }), true);
});
test("resume reschedule: everything from resume moment, order preserved, no review diversion", () => {
  const resume = new Date("2026-12-24T08:00:00Z"); // 11:00 Riyadh
  const r = planResumeReschedule([
    { id: "old", dueAt: "2026-12-10T08:00:00Z" },
    { id: "recent", dueAt: "2026-12-23T08:00:00Z" },
  ], resume, { dailyLimit: 20, sendWindowStart: "10:00", sendWindowEnd: "13:00", spacingMinutes: 5 });
  assert.deepEqual(r.review, []);
  assert.deepEqual(r.assignments.map((x) => x.id), ["old", "recent"]);
  assert.ok(r.assignments[0].newDueAt.getTime() >= resume.getTime());
  assert.equal(r.assignments[1].newDueAt.getTime() - r.assignments[0].newDueAt.getTime(), 5 * 60000);
});

import { holdReasonAr, canReleaseHold, isResumeTransition, isSendingBlocked, isFollowupEnabled, parseDailyLimit } from "../src/lib/services/campaign-gates";

test("wave0: closing hold expires into a decision item, review/journey holds persist", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  assert.equal(isHeld({ sendHoldReason: "closing_held", holdUntil: "2026-12-25T12:00:00Z" }, now), true);
  assert.equal(isHeld({ sendHoldReason: "closing_held", holdUntil: "2026-12-23T12:00:00Z" }, now), false);
  assert.equal(isHeld({ sendHoldReason: "human_review_overdue" }, now), true);
  assert.equal(isHeld({ sendHoldReason: "journey_stopped" }, now), true);
});

test("wave0: only closing/overdue holds are owner-releasable", () => {
  assert.equal(canReleaseHold({ status: "Draft", sendHoldReason: "closing_held" }), true);
  assert.equal(canReleaseHold({ status: "Approved", sendHoldReason: "human_review_overdue" }), true);
  assert.equal(canReleaseHold({ status: "Draft", sendHoldReason: "journey_stopped" }), false);
  assert.equal(canReleaseHold({ status: "Sent", sendHoldReason: "closing_held" }), false);
  assert.equal(canReleaseHold({ status: "Draft", sendHoldReason: null }), false);
});

test("wave0: hold reasons render Arabic, never raw codes", () => {
  assert.match(holdReasonAr("closing_held"), /رسالة أخيرة/);
  assert.match(holdReasonAr("global_daily_limit_reached"), /مجموع رسائل الاستهداف اليوم من كل الحملات/);
  assert.doesNotMatch(holdReasonAr("some_unknown_code"), /some_unknown_code/);
  assert.match(holdReasonAr(null), /مو مسجل/);
});

test("wave0: resume transition requires fully unblocked (status + switch)", () => {
  assert.equal(isSendingBlocked({ status: "Active", sendingPaused: true }), true);
  assert.equal(isResumeTransition({ status: "Paused", sendingPaused: false }, { status: "Active", sendingPaused: false }), true);
  assert.equal(isResumeTransition({ status: "Paused", sendingPaused: false }, { status: "Active", sendingPaused: true }), false);
  assert.equal(isResumeTransition({ status: "Active", sendingPaused: true }, { status: "Active", sendingPaused: false }), true);
  assert.equal(isResumeTransition({ status: "Active", sendingPaused: false }, { status: "Active", sendingPaused: false }), false);
  assert.equal(isResumeTransition(null, { status: "Active", sendingPaused: false }), false);
});

test("wave0: followupEnabled enforced; explicit zero daily limit stays zero", () => {
  assert.equal(isFollowupEnabled({ followupEnabled: false }, true), false);
  assert.equal(isFollowupEnabled({ followupEnabled: true }, false), false);
  assert.equal(isFollowupEnabled({ followupEnabled: true }, true), true);
  assert.equal(parseDailyLimit("0", 20), 0);
  assert.equal(parseDailyLimit(0, 20), 0);
  assert.equal(parseDailyLimit("", 20), 20);
  assert.equal(parseDailyLimit("abc", 20), 20);
  assert.equal(parseDailyLimit("35", 20), 35);
  assert.equal(parseDailyLimit("-3", 20), 0);
});

import { classifyQueueLane, summarizeBulkPreview } from "../src/lib/services/campaign-gates";

test("wave1: lane precedence — held approved is held, never ready", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  // Closing not yet due -> scheduled later, not a decision item.
  assert.equal(classifyQueueLane({ status: "Approved", contentGenerated: true, sendHoldReason: "closing_held", holdUntil: "2026-12-27T12:00:00Z" }, now), "scheduled_later");
  // Pre-written closing with no stamped due date is also scheduled later.
  assert.equal(classifyQueueLane({ status: "Draft", contentGenerated: true, sendHoldReason: "closing_held" }, now), "scheduled_later");
  assert.equal(classifyQueueLane({ status: "Draft", contentGenerated: true, sendHoldReason: "deferred_by_owner", holdUntil: "2026-12-27T12:00:00Z" }, now), "scheduled_later");
  // Expired closing stays a decision item until released.
  assert.equal(classifyQueueLane({ status: "Draft", contentGenerated: true, sendHoldReason: "closing_held", holdUntil: "2026-12-20T12:00:00Z" }, now), "held");
  assert.equal(classifyQueueLane({ status: "Approved", contentGenerated: true }, now), "ready");
  assert.equal(classifyQueueLane({ status: "Draft", contentGenerated: true }, now), "awaiting");
  assert.equal(classifyQueueLane({ status: "Draft", contentGenerated: false }, now), "ungenerated");
  assert.equal(classifyQueueLane({ status: "Failed", contentGenerated: true }, now), "failed");
  assert.equal(classifyQueueLane({ status: "Bounced", contentGenerated: true }, now), "failed");
  assert.equal(classifyQueueLane({ status: "Opened", contentGenerated: true }, now), "sent");
});

test("wave1: bulk preview counts included/excluded with Arabic reasons", () => {
  const r = summarizeBulkPreview([
    { id: "a", status: "Approved", contentGenerated: true, companyId: "c1" },
    { id: "b", status: "Draft", contentGenerated: false, companyId: "c2" },
    { id: "c", status: "Draft", contentGenerated: true, companyId: "c3", sendHoldReason: "closing_held" },
    { id: "d", status: "Approved", contentGenerated: true, companyId: "c1" },
  ], 20);
  assert.deepEqual(r.includedIds, ["a"]);
  assert.equal(r.excluded, 3);
  assert.ok(r.excludedLabels.every((x) => /[\u0600-\u06FF]/.test(x.label)));
});
