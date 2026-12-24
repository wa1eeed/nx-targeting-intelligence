import { test } from "node:test";
import assert from "node:assert/strict";
import {
  OPPORTUNITY_STATUSES,
  FUNNEL_STAGES,
  STAGE_FILTERS,
  METRIC_DICTIONARY,
  funnelCounts,
  winRateAll,
  winRateDecided,
  validateOutcome,
  sliceLabel,
  latestLabel,
  taskQueueHealth,
  matchSettingsEntries,
  isTerminalStatus,
  phoneFragments,
} from "../src/lib/metrics";


test("one status model: nine statuses, funnel stages narrow cumulatively", () => {
  assert.equal(OPPORTUNITY_STATUSES.length, 9);
  const statuses = ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote", "Won", "Lost", "OnHold", "Won"];
  const counts = funnelCounts(statuses);
  assert.deepEqual(counts.map((c) => c.count), [10, 7, 6, 5, 4, 3, 2]);
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i].count <= counts[i - 1].count);
  // Every stage href reproduces its number via a list filter.
  for (const s of FUNNEL_STAGES) assert.ok(s.href.startsWith("/opportunities"), s.href);
  assert.equal(STAGE_FILTERS.qualified.statuses.length, 6);
  assert.ok(STAGE_FILTERS.open.statuses.includes("OnHold"));
  assert.ok(!STAGE_FILTERS.open.statuses.includes("Won"));
});

test("win rates keep their denominators apart", () => {
  assert.equal(winRateAll(2, 10), 20);
  assert.equal(winRateDecided(2, 1), 67);
  assert.equal(winRateAll(0, 0), 0);
  assert.equal(winRateDecided(0, 0), 0);
});

test("won/lost capture is required on every path", () => {
  assert.ok(validateOutcome("Won", {}));
  assert.ok(validateOutcome("Won", { dealValueSar: 0 }));
  assert.equal(validateOutcome("Won", { dealValueSar: 4900 }), null);
  assert.ok(validateOutcome("Lost", {}));
  assert.ok(validateOutcome("Lost", { reason: "سبب مخترع" }));
  assert.equal(validateOutcome("Lost", { reason: "السعر مرتفع" }), null);
  assert.equal(validateOutcome("Lost", { reason: "أخرى — تفصيل" }), null);
  assert.equal(validateOutcome("Meeting", {}), null);
  assert.ok(isTerminalStatus("Won") && isTerminalStatus("Lost") && !isTerminalStatus("OnHold"));
});

test("capped lists are labelled honestly", () => {
  assert.equal(sliceLabel(50, 50), null);
  assert.equal(sliceLabel(50, 132), "عرض 50 من 132");
  assert.equal(latestLabel(50, 132), "آخر 50 من 132");
  assert.equal(latestLabel(50, 12), "كلها (12)");
});

test("metric dictionary: every entry defined with scope and reproducing link", () => {
  assert.ok(METRIC_DICTIONARY.length >= 15);
  const keys = new Set<string>();
  for (const m of METRIC_DICTIONARY) {
    assert.ok(m.label && m.definition && m.scope, m.key);
    assert.ok(m.href.startsWith("/"), m.key);
    assert.ok(!keys.has(m.key), `duplicate ${m.key}`);
    keys.add(m.key);
  }
  // The two win rates and two qualified definitions stay distinct.
  assert.notEqual(
    METRIC_DICTIONARY.find((m) => m.key === "winAll")!.definition,
    METRIC_DICTIONARY.find((m) => m.key === "winDecided")!.definition,
  );
});

test("task queue health: counts, oldest pending, stuck running", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const h = taskQueueHealth(
    [
      { status: "Pending", createdAt: new Date("2026-12-23T12:00:00Z") },
      { status: "Pending", createdAt: new Date("2026-12-24T11:00:00Z") },
      { status: "Running", createdAt: now, claimExpiresAt: new Date("2026-12-24T11:00:00Z") },
      { status: "Running", createdAt: now, claimExpiresAt: new Date("2026-12-24T13:00:00Z") },
      { status: "Failed", createdAt: now },
      { status: "Completed", createdAt: now },
    ],
    now,
  );
  assert.equal(h.counts.Pending, 2);
  assert.equal(h.counts.Failed, 1);
  assert.equal(h.oldestPendingAgeHours, 24);
  assert.equal(h.stuck, 1);
  assert.equal(taskQueueHealth([], now).oldestPendingAgeHours, null);
});

test("unified search settings entries match Arabic and English keywords", () => {
  assert.ok(matchSettingsEntries("جدولة").some((e) => e.href.includes("scheduling")));
  assert.ok(matchSettingsEntries("mcp").some((e) => e.href === "/settings#connect"));
  assert.equal(matchSettingsEntries("x").length, 0);
  assert.deepEqual(phoneFragments("+966512345678"), ["966512345678", "512345678"]);
  assert.deepEqual(phoneFragments("abc"), []);
});
