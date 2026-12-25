import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EXCEPTIONAL_OWNER_SEND_BYPASSED_REASONS,
  applyExceptionalOwnerSend,
  evaluateSendGate,
} from "../src/lib/services/campaign-gates";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("exceptional owner send bypasses exactly the timing/throughput reasons, nothing else", () => {
  // The bypass list is pinned: widening it must fail this test on purpose.
  assert.deepEqual([...EXCEPTIONAL_OWNER_SEND_BYPASSED_REASONS].sort(), [
    "auto_send_disabled",
    "campaign_hourly_limit_reached",
    "hourly_limit_reached",
    "outside_send_days",
    "outside_send_window",
    "send_spacing",
  ]);
});

test("Friday follow-up: outside_send_days alone no longer blocks an exceptional send", () => {
  const r = applyExceptionalOwnerSend(["outside_send_days"], true);
  assert.deepEqual(r.reasons, []);
  assert.deepEqual(r.bypassedReasons, ["outside_send_days"]);
});

test("hourly caps, window, spacing and master switch are all bypassed together", () => {
  const r = applyExceptionalOwnerSend(
    [
      "outside_send_window",
      "hourly_limit_reached",
      "campaign_hourly_limit_reached",
      "send_spacing",
      "auto_send_disabled",
    ],
    true,
  );
  assert.deepEqual(r.reasons, []);
  assert.equal(r.bypassedReasons.length, 5);
});

test("every safety reason still blocks an exceptional send", () => {
  const safety = [
    "invalid_email",
    "suppressed",
    "outreach_stopped",
    "contact_ineligible",
    "contact_unsubscribed",
    "campaign_paused",
    "campaign_research_only",
    "campaign_daily_limit_reached",
    "global_daily_limit_reached",
    "cooldown_48h",
    "health_bounce_stop",
    "health_complaint_stop",
    "not_approved",
    "content_not_generated",
    "duplicate_message",
    "closing_held",
    "journey_stopped",
  ];
  for (const reason of safety) {
    const r = applyExceptionalOwnerSend([reason], true);
    assert.deepEqual(r.reasons, [reason], reason);
    assert.deepEqual(r.bypassedReasons, [], reason);
  }
});

test("mixed reasons: only the bypassable ones are dropped, the rest still block", () => {
  const r = applyExceptionalOwnerSend(
    ["outside_send_days", "hourly_limit_reached", "global_daily_limit_reached", "cooldown_48h"],
    true,
  );
  assert.deepEqual(r.reasons, ["global_daily_limit_reached", "cooldown_48h"]);
  assert.deepEqual(r.bypassedReasons, ["outside_send_days", "hourly_limit_reached"]);
});

test("without the explicit flag nothing is bypassed", () => {
  for (const flag of [undefined, false] as const) {
    const r = applyExceptionalOwnerSend(["outside_send_days", "hourly_limit_reached"], flag);
    assert.deepEqual(r.reasons, ["outside_send_days", "hourly_limit_reached"]);
    assert.deepEqual(r.bypassedReasons, []);
  }
});

test("send gate is untouched by the exception: approved + generated + active + not suppressed", () => {
  assert.deepEqual(
    evaluateSendGate({ status: "Draft", contentGenerated: true, campaignStatus: "Active" }).reasons,
    ["not_approved"],
  );
  assert.deepEqual(
    evaluateSendGate({ status: "Approved", contentGenerated: false, campaignStatus: "Active" }).reasons,
    ["content_not_generated"],
  );
  assert.deepEqual(
    evaluateSendGate({ status: "Approved", contentGenerated: true, campaignStatus: "Paused" }).reasons,
    ["campaign_paused"],
  );
  assert.deepEqual(
    evaluateSendGate({ status: "Approved", contentGenerated: true, campaignStatus: "Active", campaignSendingPaused: true }).reasons,
    ["campaign_paused"],
  );
  assert.deepEqual(
    evaluateSendGate({ status: "Approved", contentGenerated: true, campaignStatus: "Active", suppressed: true }).reasons,
    ["suppressed"],
  );
});

test("wiring: sendApprovedEmail threads the flag into eligibility and audit-logs the exceptional send", () => {
  const emails = read("src/lib/services/emails.ts");
  assert.match(emails, /exceptionalOwnerSend\?: boolean/);
  assert.match(emails, /exceptionalOwnerSend: exceptional,/);
  assert.match(emails, /applyExceptionalOwnerSend\(reasons, opts\.exceptionalOwnerSend\)/);
  assert.match(emails, /tool: "email\.exceptional_owner_send"/);
  // De-dup and the send gate run regardless of the flag (no conditional skip).
  assert.match(emails, /duplicate_message/);
  assert.doesNotMatch(emails, /exceptional[^\n]*duplicate|duplicate[^\n]*exceptional \?/);
});

test("wiring: MCP send_approved_email exposes exceptionalOwnerSend and passes it through", () => {
  const tools = read("src/lib/mcp/tools.ts");
  assert.match(tools, /exceptionalOwnerSend: z\.boolean\(\)\.optional\(\)/);
  assert.match(tools, /exceptionalOwnerSend: a\.exceptionalOwnerSend === true/);
});
