import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isClosingAutoDispatchEligible, planResumeReschedule } from "../src/lib/services/campaign-gates";

const now = new Date("2027-01-02T07:00:00Z");
const due = {
  status: "Draft", contentGenerated: true, sendHoldReason: "closing_held",
  holdUntil: "2027-01-02T06:00:00Z", campaignStatus: "Active",
  campaignSendingPaused: false, campaignMode: "RestrictedAutoSend",
  journeyStatus: "active", masterAutoSend: true, now,
};

test("closing auto-dispatch: due closing in RestrictedAutoSend sends itself", () => {
  assert.equal(isClosingAutoDispatchEligible(due), true);
});
test("closing auto-dispatch: reply/bounce/suppression/paused/manual/not-yet-due all block", () => {
  assert.equal(isClosingAutoDispatchEligible({ ...due, hasInbound: true }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...due, hasBounceOrComplaint: true }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...due, suppressed: true }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...due, campaignStatus: "Paused" }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...due, campaignSendingPaused: true }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...due, campaignMode: "ManualApproval" }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...due, journeyStatus: "stopped" }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...due, holdUntil: "2027-01-03T06:00:00Z" }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...due, masterAutoSend: false }), false);
});
test("resume: long pause reschedules all from resume, daily cap spreads days", () => {
  const resume = new Date("2026-12-26T04:00:00Z"); // 07:00 Riyadh
  const r = planResumeReschedule(
    [{ id: "a", dueAt: "2026-11-01T04:00:00Z" }, { id: "b", dueAt: "2026-11-02T04:00:00Z" }, { id: "c", dueAt: "2026-11-03T04:00:00Z" }],
    resume, { dailyLimit: 2, sendWindowStart: "07:00", sendWindowEnd: "15:00", spacingMinutes: 10, sendDays: [0,1,2,3,4,5,6] });
  assert.deepEqual(r.assignments.map((x) => x.id), ["a", "b", "c"]);
  assert.equal(r.review.length, 0);
  assert.ok(r.assignments[2].newDueAt.getTime() > r.assignments[1].newDueAt.getTime() + 3600000);
});
test("stop semantics wired: event steps, journey drafts, task claim all gated", () => {
  const journey = readFileSync("src/lib/services/journey.ts", "utf8");
  assert.match(journey, /if \(isCampaignSendingPaused\(opp\.campaign\)\) return;/);
  assert.match(journey, /dispatchDueClosings/);
  const emails = readFileSync("src/lib/services/emails.ts", "utf8");
  assert.doesNotMatch(emails, /!input\.journeyStepId/);
  const tasks = readFileSync("src/lib/services/tasks.ts", "utf8");
  assert.match(tasks, /campaign_stopped/);
  assert.match(tasks, /notIn: \["Paused", "Archived"\]/);
});
