import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DISPATCHED_EMAIL_STATUSES, DELIVERED_EMAIL_STATUSES, isDispatchedStatus,
  shouldAdvanceToContacted, isGenericEmail, pipelineCoverage,
  measurementHealth, campaignKpis, isPositiveReply, abMinPerVariant,
} from "../src/lib/campaign-metrics";
import { abVerdict, explainForecast } from "../src/lib/growth";
import { COUNTER_DEFINITIONS } from "../src/lib/counter-definitions";
import { campaignLaunchGates, launchBlocked, campaignReadiness } from "../src/lib/campaign-readiness";
import { defaultMessageGuide, compileGuide } from "../src/lib/services/message-guide";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("A: only pre-contacted stages advance on dispatch, never regress", () => {
  assert.equal(shouldAdvanceToContacted("New"), true);
  assert.equal(shouldAdvanceToContacted("Qualified"), true);
  for (const s of ["Contacted", "Replied", "Meeting", "Quote", "Won", "Lost", "OnHold"]) {
    assert.equal(shouldAdvanceToContacted(s), false, s);
  }
  const emails = read("src/lib/services/emails.ts");
  assert.match(emails, /advanceOpportunityToContacted\(email\.opportunityId\)/);
  assert.match(emails, /status: \{ in: \[\.\.\.PRE_CONTACTED_STATUSES\]/);
  const migration = read("prisma/migrations/20270101080000_contacted_stage_backfill/migration.sql");
  assert.match(migration, /status" IN \('New', 'Qualified'\)/);
  assert.match(migration, /"sentAt" IS NOT NULL/);
  assert.doesNotMatch(migration.split("UPDATE")[1], /Replied|Meeting|Won|Lost|OnHold/);
});

test("B: pipeline value shows coverage and hides weighted below 50%", () => {
  const sparse = pipelineCoverage([
    { status: "Qualified", estimatedValue: 4900, qualificationScore: 80 },
    { status: "Contacted", estimatedValue: null, qualificationScore: 90 },
    { status: "New", estimatedValue: null, qualificationScore: 50 },
    { status: "Won", estimatedValue: 99999, qualificationScore: 100 },
  ]);
  assert.equal(sparse.openCount, 3);
  assert.equal(sparse.valuedCount, 1);
  assert.equal(sparse.coveragePercent, 33);
  assert.equal(sparse.showWeighted, false);
  assert.match(sparse.label, /أغلبها غير مدخلة/);
  assert.match(sparse.note, /مخفية/);
  const dense = pipelineCoverage([
    { status: "Quote", estimatedValue: 10000, qualificationScore: 50 },
    { status: "Replied", estimatedValue: 4900, qualificationScore: 50 },
  ]);
  assert.equal(dense.coveragePercent, 100);
  assert.equal(dense.showWeighted, true);
  const f = explainForecast([{ status: "Quote", valueSar: 10000 }, { status: "New", valueSar: 0 }, { status: "New", valueSar: 0 }]);
  assert.equal(f.showWeighted, false);
  assert.match(f.note, /أغلبها غير مدخلة/);
  assert.doesNotMatch(f.note, /^التوقع/);
});

test("C: one «رسائل طلعت» includes bounced/complained; delivered separate", () => {
  assert.ok(isDispatchedStatus("Bounced") && isDispatchedStatus("Complained"));
  assert.ok(!isDispatchedStatus("Queued") && !isDispatchedStatus("Failed") && !isDispatchedStatus("Draft"));
  assert.deepEqual([...DELIVERED_EMAIL_STATUSES], ["Delivered", "Opened", "Clicked"]);
  assert.equal(DISPATCHED_EMAIL_STATUSES.length, 6);
  assert.match(COUNTER_DEFINITIONS.sentTotal, /شاملة المرتدة والمشتكى منها/);
  assert.match(COUNTER_DEFINITIONS.deliveredTotal, /عدّاد منفصل/);
  assert.match(COUNTER_DEFINITIONS.replyRate, /الفرص اللي تواصلنا معها فعلاً/);
  const stats = read("src/lib/services/stats.ts");
  assert.match(stats, /sentAt: \{ not: null \}/);
  assert.doesNotMatch(stats, /SENT_LANE_STATUSES/);
});

test("D: A/B minimum sample is computed, no early winner, reply for no-open", () => {
  assert.ok(abMinPerVariant("click", 0.03) >= 200);
  assert.ok(abMinPerVariant("reply", 0.01) > abMinPerVariant("click", 0.03));
  assert.ok(abMinPerVariant("click", 0.5) >= 200);
  const early = abVerdict({ sent: 30, clicked: 10, replied: 0 }, { sent: 30, clicked: 0, replied: 0 });
  assert.equal(early.winner, null);
  assert.equal(early.suggestedWinner, null);
  assert.equal(early.sampleSufficient, false);
  assert.match(early.note, /العينة غير كافية للحكم/);
  assert.match(early.note, /احكم بالرد لا بالنقر/);
  const weak = abVerdict({ sent: 100, clicked: 10, replied: 1 }, { sent: 100, clicked: 6, replied: 4 });
  assert.equal(weak.winner, null);
  const strong = abVerdict({ sent: 200, clicked: 20, replied: 10 }, { sent: 200, clicked: 25, replied: 30 });
  assert.equal(strong.sampleSufficient, true);
  assert.equal(strong.suggestedWinner, "B");
});

test("E: conversion report returns outreach funnel + definitions + errors", () => {
  const src = read("src/lib/services/subscribers.ts");
  assert.match(src, /outreachFunnel/);
  assert.match(src, /definitions/);
  assert.match(src, /errors\.push/);
  assert.doesNotMatch(src, /catch\(\(\) => 0\)/);
  const tools = read("src/lib/mcp/tools.ts");
  assert.match(tools, /get_campaign_kpis/);
  assert.doesNotMatch(tools, /بعد 30 لكل نسخة/);
});

test("F: KPIs — positive reply, meetings/100, segments, cohorts, health", () => {
  assert.equal(isGenericEmail("info@acme.sa"), true);
  assert.equal(isGenericEmail("sales@acme.sa"), true);
  assert.equal(isGenericEmail("ahmed@acme.sa"), false);
  assert.equal(isPositiveReply({ classification: "other", intent: "not_now" }), false);
  assert.equal(isPositiveReply({ classification: "interested" }), true);
  assert.equal(isPositiveReply({ intent: "meeting" }), true);
  assert.equal(measurementHealth(100, 0).suspect, true);
  assert.match(measurementHealth(100, 0).label, /قياس الفتح مشكوك/);
  assert.equal(measurementHealth(49, 0).suspect, false);
  assert.equal(measurementHealth(100, 3).suspect, false);

  const now = new Date("2027-01-01T12:00:00+03:00");
  const out = [
    { status: "Delivered", sentAt: "2026-12-20T09:00:00+03:00", toEmail: "info@a.sa", opportunityId: "o1", activity: "مقاولات", city: "الرياض" },
    { status: "Clicked", sentAt: "2026-12-31T09:00:00+03:00", clickedAt: "2026-12-31T10:00:00+03:00", toEmail: "ahmed@b.sa", opportunityId: "o2", activity: "مقاولات", city: "جدة" },
    { status: "Bounced", sentAt: "2026-12-31T09:00:00+03:00", toEmail: "info@c.sa", opportunityId: "o3", activity: "تشطيب", city: "الرياض" },
  ];
  const k = campaignKpis({
    outbound: out as any,
    inbound: [
      { opportunityId: "o1", classification: "other", intent: "not_now" },
      { opportunityId: "o2", classification: "interested", intent: "meeting" },
    ],
    contactedOpportunities: 3, meetings: 1, now,
  });
  assert.equal(k.sent, 3); // bounced included
  assert.equal(k.delivered, 2);
  assert.equal(k.replies, 2);
  assert.equal(k.positiveReplies, 1);
  assert.equal(k.replyRatePercent, 66.7);
  assert.equal(k.positiveReplyRatePercent, 33.3);
  assert.equal(k.meetingsPer100Sent, 33.3);
  assert.equal(k.genericEmailPercent, 66.7);
  assert.equal(k.formulaCohorts.preV6.sent, 1);
  assert.equal(k.formulaCohorts.v6.sent, 2);
  assert.equal(k.segments.byEmailKind.length, 2);
  assert.ok(k.segments.byCity.some((r) => r.key === "الرياض" && r.sent === 2));
  assert.ok(k.segments.bySectorActivity.some((r) => r.key === "مقاولات" && r.positiveReplies === 1));
});

test("G: launch gates warn/block; readiness checklist; guide lessons", () => {
  const bad = campaignLaunchGates({
    genericEmailPercent: 93, segmentSize: 357, proof: "missing",
    suppressionChecked: false, expectedBouncePercent: 7, measurementHealthy: false,
  });
  assert.equal(launchBlocked(bad), true);
  assert.equal(bad.find((g) => g.key === "generic_email")!.level, "block");
  assert.equal(bad.find((g) => g.key === "measurement_health")!.level, "block");
  assert.equal(bad.find((g) => g.key === "kill_criteria")!.level, "warn");
  const good = campaignLaunchGates({
    genericEmailPercent: 20, segmentSize: 200, oneOfferOnePain: true, proof: "present",
    singleLowFrictionCta: true, suppressionChecked: true, expectedBouncePercent: 1,
    measurementHealthy: true, killCriteria: "نوقف إذا الرد الإيجابي أقل من 1% بعد 300 واصلة",
    namedDecisionMakerPreferred: true,
  });
  assert.equal(launchBlocked(good), false);
  assert.ok(good.every((g) => g.level === "ok"));
  const readiness = campaignReadiness({ name: "ح", product: "p", targetDescription: "t", targetingCriteria: "صاحب قرار" });
  assert.ok(readiness.some((i) => i.key === "kill_criteria" && !i.done));
  assert.ok(readiness.some((i) => i.key === "named_decision_maker" && i.done));
  const guide = compileGuide(defaultMessageGuide(), "email");
  assert.match(guide, /93% بريد عام/);
  assert.match(guide, /قياس الفتح مشكوك/);
  assert.match(guide, /معايير إيقاف مكتوبة قبل الإطلاق/);
  const critique = read("docs/CAMPAIGN-FORMULA-CRITIQUE-2027-01-01.md");
  assert.match(critique, /كتبها NXA/);
  assert.match(critique, /93%/);
});
