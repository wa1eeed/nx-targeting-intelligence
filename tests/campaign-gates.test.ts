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
