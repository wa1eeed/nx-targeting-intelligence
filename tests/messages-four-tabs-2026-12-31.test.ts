import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MESSAGE_TABS, SENT_FILTERS, classifyMessageTab, messageTabWhere,
  resolveMessageTabParam, sentFilterWhere,
} from "../src/lib/services/campaign-gates";

const now = new Date("2026-12-31T00:00:00Z");
const future = new Date("2027-01-03T04:00:00Z");
const base = { contentGenerated: true, sendHoldReason: null, holdUntil: null };

test("four tabs only, owner-clear names", () => {
  assert.deepEqual(MESSAGE_TABS.map((t) => t.label),
    ["بتطلع لحالها", "تحتاج قرارك", "ما انكتبت للحين", "طلعت"]);
});

test("approved, scheduled closing and AI-mode drafts go out on their own", () => {
  assert.equal(classifyMessageTab({ ...base, status: "Approved" }, "RestrictedAutoSend", now), "outgoing");
  assert.equal(classifyMessageTab(
    { status: "Draft", contentGenerated: true, sendHoldReason: "closing_held", holdUntil: future },
    "RestrictedAutoSend", now), "outgoing");
  // AI-mode generated draft: system work, never an owner decision.
  assert.equal(classifyMessageTab({ ...base, status: "Draft" }, "RestrictedAutoSend", now), "outgoing");
});

test("decision tab holds only genuine owner decisions", () => {
  assert.equal(classifyMessageTab({ ...base, status: "Draft" }, "ManualApproval", now), "decision");
  assert.equal(classifyMessageTab({ ...base, status: "Draft" }, null, now), "decision");
  assert.equal(classifyMessageTab(
    { status: "Draft", contentGenerated: true, sendHoldReason: "human_review_overdue", holdUntil: null },
    "RestrictedAutoSend", now), "decision");
});

test("templates unwritten; sent and not-delivered share the sent tab", () => {
  assert.equal(classifyMessageTab(
    { status: "Draft", contentGenerated: false, sendHoldReason: null, holdUntil: null },
    "RestrictedAutoSend", now), "unwritten");
  for (const status of ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Failed", "Complained"]) {
    assert.equal(classifyMessageTab({ ...base, status }, "RestrictedAutoSend", now), "sent", status);
  }
});

test("sent filters: ما وصلت is a filter with bounce/fail/complaint", () => {
  assert.deepEqual(SENT_FILTERS.map((f) => f.label), ["الكل", "وصلت", "انفتحت", "انضغطت", "ما وصلت"]);
  assert.deepEqual(sentFilterWhere("not_delivered"), { status: { in: ["Failed", "Bounced", "Complained"] } });
  assert.deepEqual(sentFilterWhere("delivered"), { status: { in: ["Delivered", "Opened", "Clicked"] } });
  assert.deepEqual(sentFilterWhere("opened"), { status: { in: ["Opened", "Clicked"] } });
});

test("old lane links map to new tab and filter", () => {
  assert.deepEqual(resolveMessageTabParam({ lane: "failed" }), { tab: "sent", filter: "not_delivered" });
  assert.deepEqual(resolveMessageTabParam({ lane: "ungenerated" }), { tab: "unwritten", filter: "all" });
  assert.deepEqual(resolveMessageTabParam({ lane: "ready" }), { tab: "outgoing", filter: "all" });
  assert.deepEqual(resolveMessageTabParam({ lane: "scheduled_later" }), { tab: "outgoing", filter: "all" });
  assert.deepEqual(resolveMessageTabParam({ lane: "held" }), { tab: "decision", filter: "all" });
  assert.deepEqual(resolveMessageTabParam({ lane: "awaiting" }), { tab: "decision", filter: "all" });
  assert.deepEqual(resolveMessageTabParam({ status: "sent" }), { tab: "sent", filter: "all" });
  assert.deepEqual(resolveMessageTabParam({ tab: "sent", filter: "opened" }), { tab: "sent", filter: "opened" });
  assert.deepEqual(resolveMessageTabParam({}), { tab: "outgoing", filter: "all" });
});

test("tab where clauses are built from lane definitions, mutually exclusive by construction", () => {
  const outgoing = JSON.stringify(messageTabWhere("outgoing", now));
  const decision = JSON.stringify(messageTabWhere("decision", now));
  assert.match(outgoing, /RestrictedAutoSend/);
  assert.match(decision, /"not":"RestrictedAutoSend"/);
  assert.match(JSON.stringify(messageTabWhere("unwritten", now)), /"contentGenerated":false/);
  assert.match(JSON.stringify(messageTabWhere("sent", now, "not_delivered")), /Bounced/);
});
