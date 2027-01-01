import { test } from "node:test";
import assert from "node:assert/strict";
import { abVerdict, twoProportionZTest, interestScore, explainForecast } from "../src/lib/growth";
import {
  validateJourney, simulateJourney, reorderSteps, computeSlots, zonedTimeToUtc,
  parseSpf, parseDmarc, parseDkim, webhookBackoffMinutes, NURTURE_STEPS,
} from "../src/lib/growth-complete";
import { encryptSecret, decryptSecret, maskedSecretState } from "../src/lib/secret-box";
import { normalizeWhatsAppPhone } from "../src/lib/services/whatsapp-provider";
import { guardedAttempts, blockedAttempts, parseMcpPermissions, MCP_PERMISSION_DEFAULTS } from "../src/lib/mcp-permissions";

test("A/B z-test: significant difference yields suggested winner, noise does not", () => {
  const z = twoProportionZTest({ successes: 10, total: 200 }, { successes: 30, total: 200 });
  assert.ok(z.zScore > 0);
  assert.equal(z.significant, true);
  const noise = twoProportionZTest({ successes: 10, total: 100 }, { successes: 12, total: 100 });
  assert.equal(noise.significant, false);

  const strong = abVerdict({ sent: 200, clicked: 20, replied: 10 }, { sent: 200, clicked: 25, replied: 30 });
  assert.equal(strong.winner, "B");
  assert.equal(strong.suggestedWinner, "B");
  assert.equal(strong.metric, "reply");
  assert.ok(strong.confidencePercent >= 95);

  const weak = abVerdict({ sent: 100, clicked: 10, replied: 1 }, { sent: 100, clicked: 6, replied: 4 });
  assert.equal(weak.winner, null); // 100/variant is below the computed minimum — no leader named
  assert.equal(weak.suggestedWinner, null);
  assert.match(weak.note, /العينة غير كافية للحكم/);
});

test("interest factors explain every point in Arabic", () => {
  const i = interestScore({ opens: 3, clicks: 2, replies: 1, interestedReply: true, lastEventAt: new Date() });
  assert.equal(i.level, "hot");
  assert.ok(i.factors.length >= 3);
  assert.ok(i.factors.every((f) => f.label.length > 2));
  const decayed = interestScore({ opens: 1, clicks: 1, replies: 0, interestedReply: false, lastEventAt: new Date(Date.now() - 40 * 86400000) });
  assert.ok(decayed.factors.some((f) => f.key === "decay_30" && f.points < 0));
});

test("forecast explanation breaks down by stage", () => {
  const f = explainForecast([
    { status: "Quote", valueSar: 10000 }, { status: "Replied", valueSar: 4900 }, { status: "Won", valueSar: 99999 },
  ]);
  assert.equal(f.openCount, 2);
  assert.equal(f.byStage[0].status, "Quote");
  assert.equal(f.byStage[0].probabilityPercent, 70);
  assert.match(f.note, /أغلبها غير مدخلة|للترتيب بس/);
});

test("journey validation: Arabic error per problem, non-email auto_send banned", () => {
  const bad = validateJourney({
    enabled: true,
    steps: [
      { id: "a", trigger: { on: "clicked" }, action: "queue", channel: "email", subject: "", body: "" },
      { id: "a", trigger: { on: "no_reply", afterDays: 0 }, action: "auto_send", channel: "whatsapp" },
      { id: "b", trigger: { on: "opened" }, action: "queue", channel: "email", subject: "s", body: "b", abTest: { enabled: true, splitPercentB: 99 } },
    ] as any,
  });
  assert.equal(bad.ok, false);
  const messages = bad.errors.map((e) => e.message).join(" | ");
  assert.match(messages, /موضوعاً/);
  assert.match(messages, /مكرر/);
  assert.match(messages, /مهام فقط/);
  assert.match(messages, /بين 5% و95%/);
  assert.match(messages, /النسخة B فارغة/);

  const good = validateJourney({
    enabled: true,
    steps: [{ id: "s1", trigger: { on: "no_reply", afterDays: 7 }, action: "queue", channel: "email", subject: "آخر رسالة", body: "نص" }],
  });
  assert.equal(good.ok, true);
});

test("journey simulation: reply/booked exits, triggers fire/skip honestly", () => {
  const journey = {
    enabled: true,
    steps: [
      { id: "c", name: "نقر", trigger: { on: "clicked" }, action: "queue", channel: "call" },
      { id: "o", name: "فتح", trigger: { on: "opened" }, action: "queue", channel: "email", subject: "s", body: "b" },
      { id: "last", name: "أخيرة", trigger: { on: "no_reply", afterDays: 7 }, action: "queue", channel: "email", subject: "s", body: "b" },
    ] as any,
  };
  const clicked = simulateJourney(journey, ["clicked"]);
  assert.deepEqual(clicked.steps.map((s) => s.outcome), ["fires", "fires", "fires"]);
  const silent = simulateJourney(journey, ["none"]);
  assert.deepEqual(silent.steps.map((s) => s.outcome), ["skipped", "skipped", "fires"]);
  const replied = simulateJourney(journey, ["clicked", "replied"]);
  assert.ok(replied.steps.every((s) => s.outcome === "exits"));
  assert.match(replied.exitReason!, /ردّ/);
  const booked = simulateJourney(journey, ["booked"]);
  assert.match(booked.exitReason!, /حجز/);
});

test("reorderSteps moves without losing steps", () => {
  const steps = [{ id: "a" }, { id: "b" }, { id: "c" }] as any;
  assert.deepEqual(reorderSteps(steps, "c", 0).map((s: any) => s.id), ["c", "a", "b"]);
  assert.deepEqual(reorderSteps(steps, "missing", 0).map((s: any) => s.id), ["a", "b", "c"]);
});

test("booking slots: Riyadh hours, min notice, busy conflict + buffer", () => {
  // 2026-12-29 is a Tuesday. 05:00Z = 08:00 Riyadh.
  const now = new Date("2026-12-29T05:00:00Z");
  const settings = {
    durationMinutes: 30, bufferMinutes: 0, minNoticeHours: 2, maxDaysAhead: 2,
    timezone: "Asia/Riyadh",
    weeklyHours: { "2": [["09:00", "12:00"]] as [string, string][] },
  };
  const slots = computeSlots(settings, [], now);
  // Earliest = 10:00 Riyadh (08:00 + 2h notice): 10:00, 10:30, 11:00, 11:30
  assert.equal(slots.length, 4);
  assert.equal(slots[0].startsAt, "2026-12-29T07:00:00.000Z"); // 10:00 Riyadh
  const busy = [{ startsAt: slots[0].startsAt, endsAt: slots[0].endsAt }];
  assert.equal(computeSlots(settings, busy, now).length, 3);
  // Buffer eats the neighbouring slot too.
  assert.ok(computeSlots({ ...settings, bufferMinutes: 30 }, busy, now).length < 3);
});

test("zonedTimeToUtc handles Riyadh and DST timezones", () => {
  assert.equal(zonedTimeToUtc(2026, 12, 29, 10, 0, "Asia/Riyadh").toISOString(), "2026-12-29T07:00:00.000Z");
  // New York winter = UTC-5, summer = UTC-4.
  assert.equal(zonedTimeToUtc(2026, 1, 15, 10, 0, "America/New_York").toISOString(), "2026-01-15T15:00:00.000Z");
  assert.equal(zonedTimeToUtc(2026, 7, 15, 10, 0, "America/New_York").toISOString(), "2026-07-15T14:00:00.000Z");
});

test("DNS parsers: SPF/DMARC/DKIM states with Arabic fixes", () => {
  assert.equal(parseSpf([["v=spf1 include:_spf.resend.com -all"]]).status, "ok");
  assert.equal(parseSpf([["v=spf1 +all"]]).status, "fail");
  assert.equal(parseSpf([]).status, "missing");
  assert.match(parseSpf([]).fixAr, /TXT/);
  assert.equal(parseDmarc([["v=DMARC1; p=reject; rua=mailto:d@x.sa"]]).status, "ok");
  assert.equal(parseDmarc([["v=DMARC1; p=none"]]).status, "warn");
  assert.equal(parseDmarc([]).status, "missing");
  assert.equal(parseDkim("resend", [["v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQ"]]).status, "ok");
  assert.equal(parseDkim("resend", [["v=DKIM1; p="]]).status, "fail");
  assert.equal(parseDkim("resend", []).status, "missing");
});

test("webhook backoff grows and caps", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 9].map(webhookBackoffMinutes), [1, 5, 30, 120, 720, 720]);
});

test("secret box round-trips and masks", () => {
  const stored = encryptSecret("super-secret-key-1234");
  assert.ok(!stored.includes("super-secret"));
  assert.equal(decryptSecret(stored), "super-secret-key-1234");
  assert.equal(decryptSecret("garbage"), "");
  const masked = maskedSecretState(stored);
  assert.equal(masked.configured, true);
  assert.ok(!masked.masked.includes("super"));
  assert.match(masked.masked, /1234$/);
});

test("WhatsApp phone normalization (Saudi forms)", () => {
  assert.equal(normalizeWhatsAppPhone("05551234567"), "9665551234567");
  assert.equal(normalizeWhatsAppPhone("+966 55 512 34567"), "9665551234567");
  assert.equal(normalizeWhatsAppPhone("009665551234567"), "9665551234567");
  assert.equal(normalizeWhatsAppPhone("555123456"), "966555123456");
});

test("MCP growth writes are permission-gated, reads are not", () => {
  const attempts = guardedAttempts("apply_ab_winner", {}, null);
  assert.equal(attempts.length, 1);
  assert.equal(blockedAttempts(MCP_PERMISSION_DEFAULTS, attempts).length, 1);
  const allowed = parseMcpPermissions({ permissions: { allowGrowthWrites: true } });
  assert.equal(blockedAttempts(allowed, attempts).length, 0);
  assert.equal(guardedAttempts("get_ab_results_by_step", {}, null).length, 0);
  assert.equal(MCP_PERMISSION_DEFAULTS.allowGrowthWrites, false);
});

test("nurture steps are tasks with increasing delays", () => {
  assert.equal(NURTURE_STEPS.length, 3);
  assert.ok(NURTURE_STEPS[2].afterDays > NURTURE_STEPS[1].afterDays);
});
