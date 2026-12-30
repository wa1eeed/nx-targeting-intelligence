import { test } from "node:test";
import assert from "node:assert/strict";
import {
  splitCountdown, countdownLabel, estimateQueueSlot,
  bounceGauge, replyWait, dailyGoal, funnelSteps,
} from "../src/lib/countdown";
import { nextScheduleOpen } from "../src/lib/services/scheduling";

test("countdown splits days/hours/minutes/seconds", () => {
  const now = new Date("2026-12-31T00:00:00Z");
  const target = new Date(now.getTime() + ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000);
  assert.deepEqual(splitCountdown(target, now), { days: 2, hours: 3, minutes: 4, seconds: 5, done: false });
  assert.equal(splitCountdown(now, now).done, true);
  assert.match(countdownLabel(splitCountdown(target, now)), /سيتم إرسالها خلال 2 يوم/);
});

test("next window opening: outside window counts to 07:00 Riyadh", () => {
  // 02:31 Riyadh = 23:31 UTC previous day; window 07:00-15:00 all days.
  const now = new Date("2026-12-30T23:31:00Z");
  const open = nextScheduleOpen({ sendDays: [0, 1, 2, 3, 4, 5, 6], windowStart: "07:00", windowEnd: "15:00" }, now);
  assert.equal(open.toISOString(), "2026-12-31T04:00:00.000Z");
  const parts = splitCountdown(open, now);
  assert.equal(parts.hours, 4);
  assert.equal(parts.minutes, 29);
});

test("queue slot estimate: spacing, hourly cap, tomorrow overflow", () => {
  const open = new Date("2026-12-31T04:00:00Z");
  const now = new Date("2026-12-31T03:00:00Z");
  const third = estimateQueueSlot({ position: 2, spacingMinutes: 3, hourlyLimit: 20, remainingToday: 80, windowOpenAt: open, now });
  assert.equal(third.at.toISOString(), "2026-12-31T04:06:00.000Z");
  assert.equal(third.tomorrow, false);
  const hourly = estimateQueueSlot({ position: 25, spacingMinutes: 3, hourlyLimit: 20, remainingToday: 80, windowOpenAt: open, now });
  assert.equal(hourly.at.toISOString(), "2026-12-31T05:15:00.000Z"); // max(75min spacing, 1h hourly)
  const overflow = estimateQueueSlot({ position: 80, spacingMinutes: 3, hourlyLimit: 20, remainingToday: 80, windowOpenAt: open, now });
  assert.equal(overflow.tomorrow, true);
  assert.equal(overflow.at.toISOString(), "2027-01-01T04:00:00.000Z");
});

test("bounce gauge vs 10% stop threshold", () => {
  assert.deepEqual(bounceGauge({ ratePct: 7, thresholdPct: 10, sent: 243, minSample: 50 }),
    { pctOfThreshold: 70, distancePct: 3, level: "near" });
  assert.equal(bounceGauge({ ratePct: 3, thresholdPct: 10, sent: 243, minSample: 50 }).level, "safe");
  assert.equal(bounceGauge({ ratePct: 11, thresholdPct: 10, sent: 243, minSample: 50 }).level, "stopped");
  assert.equal(bounceGauge({ ratePct: 20, thresholdPct: 10, sent: 10, minSample: 50 }).level, "warming");
});

test("reply waiting badge ages amber then red", () => {
  const now = new Date("2026-12-31T12:00:00Z");
  assert.equal(replyWait("2026-12-31T11:00:00Z", now).level, "calm");
  assert.equal(replyWait("2026-12-31T06:00:00Z", now).label, "ينتظر من 6 ساعات");
  assert.equal(replyWait("2026-12-31T06:00:00Z", now).level, "amber");
  assert.equal(replyWait("2026-12-29T12:00:00Z", now).level, "red");
});

test("daily goal and funnel conversions", () => {
  assert.deepEqual(dailyGoal(80, 80), { sent: 80, goal: 80, remaining: 0, pct: 100, done: true });
  assert.deepEqual(dailyGoal(36, 80), { sent: 36, goal: 80, remaining: 44, pct: 45, done: false });
  assert.deepEqual(funnelSteps([100, 80, 76, 20, 5, 2]).map((s) => s.conversionPct),
    [null, 80, 95, 26, 25, 40]);
  assert.deepEqual(funnelSteps([0, 0]).map((s) => s.conversionPct), [null, null]);
});
