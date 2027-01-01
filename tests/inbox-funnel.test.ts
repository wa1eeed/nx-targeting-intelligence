import { test } from "node:test";
import assert from "node:assert/strict";
import { INBOX_STAGES, inboxStage, inboxStageKeyForStatus, inboxStageCounts } from "../src/lib/inbox-funnel";

test("funnel segments cover every opportunity status exactly once", () => {
  const all = INBOX_STAGES.flatMap((s) => s.statuses ?? []);
  assert.deepEqual([...all].sort(), ["Contacted", "Lost", "Meeting", "New", "OnHold", "Qualified", "Quote", "Replied", "Won"]);
});

test("closed groups Won+Lost; no opportunity is its own segment", () => {
  assert.equal(inboxStageKeyForStatus("Won"), "Closed");
  assert.equal(inboxStageKeyForStatus("Lost"), "Closed");
  assert.equal(inboxStageKeyForStatus(null), "none");
  assert.equal(inboxStageKeyForStatus("Contacted"), "Contacted");
});

test("counts sum to the reply total", () => {
  const c = inboxStageCounts(["Contacted", "Replied", "Won", "Lost", null, "Contacted"]);
  assert.equal(Object.values(c).reduce((a, b) => a + b, 0), 6);
  assert.equal(c.Contacted, 2);
  assert.equal(c.Closed, 2);
  assert.equal(c.none, 1);
});

test("unknown stage key is no filter", () => {
  assert.equal(inboxStage("bogus"), null);
  assert.equal(inboxStage(undefined), null);
  assert.equal(inboxStage("Replied")?.label, "ردّ وارد");
});
