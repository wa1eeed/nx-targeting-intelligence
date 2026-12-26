import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classifyQueueLane, queueLaneWhere } from "../src/lib/services/campaign-gates";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const now = new Date("2026-12-27T00:00:00Z");

test("unheld draft (NULL hold columns) is awaiting and its where is NULL-safe", () => {
  const row = { status: "Draft", contentGenerated: true, sendHoldReason: null, holdUntil: null };
  assert.equal(classifyQueueLane(row, now), "awaiting");
  const where = JSON.stringify(queueLaneWhere("awaiting", now));
  // SQL: NOT (reason IN (...) OR holdUntil > now) is NULL for this row and
  // hid 43 contractor drafts; the where must name the NULL cases explicitly.
  assert.match(where, /"sendHoldReason":null/);
  assert.match(where, /"holdUntil":null/);
  assert.doesNotMatch(where, /"NOT"/);
});

test("bulk-send preview lives in ready lane; awaiting door is bulk approve", () => {
  const page = read("src/app/(app)/messages/page.tsx");
  assert.match(page, /lane === "ready"[^<]*<BulkSend campaignId=\{campaignId\} count=\{laneCounts\.ready\}/);
  assert.doesNotMatch(page, /<BulkSend campaignId=\{campaignId\} count=\{pendingCount\}/);
  const bulk = read("src/app/(app)/messages/bulk-send.tsx");
  assert.match(bulk, /معتمدة جاهزة/);
  assert.match(bulk, /not_approved[\s\S]*اعتماد كل الجاهزة/);
  const live = read("src/lib/services/live-status.ts");
  assert.doesNotMatch(live, /NOT: \{ OR: \[\{ sendHoldReason/);
  assert.match(live, /queueLaneWhere\("awaiting", now\)/);
});
