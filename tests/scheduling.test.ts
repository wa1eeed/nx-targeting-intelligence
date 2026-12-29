import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseSchedulingConfig,
  parseCampaignOverrides,
  resolveEffectiveScheduling,
  isWithinSendSchedule,
  nextScheduleOpen,
  scheduleChangeAt,
  closedReason,
  plannedSendAt,
  capReadyAt,
  retryDelayMinutes,
  isAutoDispatchEligible,
  journeyCapReached,
  deliveryStopReason,
  SCHEDULING_DEFAULTS,
  buildStatusSentence,
} from "../src/lib/services/scheduling";
import { selectBulkBatch } from "../src/lib/services/campaign-gates";

// 2026-12-24 is a Thursday. Riyadh = UTC+3, so 07:00Z = 10:00 Riyadh (inside 09–17).
const THU_10_RIYADH = new Date("2026-12-24T07:00:00Z");
// 2026-12-25 is a Friday (not a default send day).
const FRI_10_RIYADH = new Date("2026-12-25T07:00:00Z");
// Thursday 20:00 Riyadh = 17:00Z (after window).
const THU_20_RIYADH = new Date("2026-12-24T17:00:00Z");

test("defaults are the owner-approved review values", () => {
  const cfg = parseSchedulingConfig({});
  assert.deepEqual(cfg.sendDays, [0, 1, 2, 3, 4]);
  assert.equal(cfg.windowStart, "09:00");
  assert.equal(cfg.windowEnd, "17:00");
  assert.equal(cfg.globalDailyLimit, 20);
  assert.equal(cfg.hourlyLimit, 5);
  assert.equal(cfg.spacingMinutes, 3);
  assert.equal(cfg.cooldownHours, 48);
  assert.equal(cfg.bulkApprovedOnly, true);
  assert.equal(cfg.timezone, "Asia/Riyadh");
});

test("legacy maxEmailsPerDay is the global cap and explicit 0 stays 0", () => {
  assert.equal(parseSchedulingConfig({ maxEmailsPerDay: 0 }).globalDailyLimit, 0);
  assert.equal(parseSchedulingConfig({ maxEmailsPerDay: 35 }).globalDailyLimit, 35);
  assert.equal(parseSchedulingConfig({ globalDailyLimit: 7, maxEmailsPerDay: 35 }).globalDailyLimit, 7);
});

test("invalid values fall back, never crash", () => {
  const cfg = parseSchedulingConfig({ windowStart: "25:99", sendDays: [9, "x"], spacingMinutes: -4 });
  assert.equal(cfg.windowStart, "09:00");
  assert.deepEqual(cfg.sendDays, [0, 1, 2, 3, 4]);
  assert.equal(cfg.spacingMinutes, 0);
});

test("campaign inherits global by default and overrides per key", () => {
  const global = parseSchedulingConfig({ campaignDailyLimit: 20, windowStart: "09:00" });
  const inherited = resolveEffectiveScheduling(global, {});
  assert.equal(inherited.campaignDailyLimit, 20);
  assert.equal(inherited.sources.campaignDailyLimit, "global");

  const custom = resolveEffectiveScheduling(global, { campaignDailyLimit: 5, sendDays: [0, 1, 2, 3, 4, 5, 6] });
  assert.equal(custom.campaignDailyLimit, 5);
  assert.equal(custom.sources.campaignDailyLimit, "custom");
  assert.equal(custom.windowStart, "09:00");
  assert.equal(custom.sources.windowStart, "global");
  assert.deepEqual(custom.sendDays, [0, 1, 2, 3, 4, 5, 6]);
});

test("overrides parser keeps only known keys", () => {
  const o = parseCampaignOverrides({ campaignDailyLimit: 3, evil: true, windowEnd: "bad" });
  assert.equal(o.campaignDailyLimit, 3);
  assert.equal((o as any).evil, undefined);
  assert.equal(o.windowEnd, "17:00");
});

test("send days + window gate in Riyadh time", () => {
  const eff = SCHEDULING_DEFAULTS;
  assert.equal(isWithinSendSchedule(eff, THU_10_RIYADH), true);
  assert.equal(isWithinSendSchedule(eff, FRI_10_RIYADH), false);
  assert.equal(closedReason(eff, FRI_10_RIYADH), "outside_send_days");
  assert.equal(isWithinSendSchedule(eff, THU_20_RIYADH), false);
  assert.equal(closedReason(eff, THU_20_RIYADH), "outside_send_window");
  assert.equal(closedReason(eff, THU_10_RIYADH), null);
});

test("next opening skips Friday/Saturday to Sunday 09:00 Riyadh", () => {
  const next = nextScheduleOpen(SCHEDULING_DEFAULTS, FRI_10_RIYADH);
  // Sunday 2026-12-27 09:00 Riyadh = 06:00Z
  assert.equal(next.toISOString(), "2026-12-27T06:00:00.000Z");
  const change = scheduleChangeAt(SCHEDULING_DEFAULTS, THU_10_RIYADH);
  assert.equal(change.open, true);
  assert.equal(change.changeAt.toISOString(), "2026-12-24T14:00:00.000Z"); // 17:00 Riyadh
});

test("send-time equation takes the furthest constraint", () => {
  const eff = SCHEDULING_DEFAULTS;
  const due = new Date("2026-12-24T08:00:00Z"); // Thu 11:00 Riyadh
  const cooldown = new Date("2026-12-24T10:00:00Z"); // Thu 13:00 Riyadh
  const planned = plannedSendAt({ dueAt: due, cooldownUntil: cooldown, eff, now: THU_10_RIYADH });
  assert.equal(planned.at.toISOString(), cooldown.toISOString());
  assert.equal(planned.deferReason, "cooldown");

  // Due Friday -> pushed to Sunday opening with a days reason.
  const fri = plannedSendAt({ dueAt: FRI_10_RIYADH, eff, now: THU_10_RIYADH });
  assert.equal(fri.at.toISOString(), "2026-12-27T06:00:00.000Z");
  assert.equal(fri.deferReason, "outside_send_days");

  // Due now inside window -> now, no defer reason.
  const nowPlanned = plannedSendAt({ dueAt: THU_10_RIYADH, eff, now: THU_10_RIYADH });
  assert.equal(nowPlanned.at.getTime(), THU_10_RIYADH.getTime());
  assert.equal(nowPlanned.deferReason, null);
});

test("cap ready time: daily full waits for tomorrow opening, hourly for next hour", () => {
  const eff = SCHEDULING_DEFAULTS;
  const daily = capReadyAt({ sentTodayGlobal: 20, sentThisHourGlobal: 0, eff, now: THU_10_RIYADH });
  assert.equal(daily?.reason, "daily_limit");
  // Friday is not a send day -> Sunday opening.
  assert.equal(daily?.at.toISOString(), "2026-12-27T06:00:00.000Z");

  const hourly = capReadyAt({ sentTodayGlobal: 3, sentThisHourGlobal: 5, eff, now: THU_10_RIYADH });
  assert.equal(hourly?.reason, "hourly_limit");
  assert.equal(hourly?.at.toISOString(), "2026-12-24T08:00:00.000Z");

  assert.equal(capReadyAt({ sentTodayGlobal: 3, sentThisHourGlobal: 1, eff, now: THU_10_RIYADH }), null);
});

test("retry backoff doubles and auto-dispatch is since-gated", () => {
  assert.equal(retryDelayMinutes(1, 15), 15);
  assert.equal(retryDelayMinutes(2, 15), 30);
  assert.equal(retryDelayMinutes(3, 15), 60);

  const cfg = { masterAutoSend: true, autoSendApproved: true, autoSendApprovedSince: "2026-12-24T00:00:00Z" };
  assert.equal(isAutoDispatchEligible({ status: "Approved", approvedAt: "2026-12-23T00:00:00Z", contentGenerated: true }, cfg), false);
  assert.equal(isAutoDispatchEligible({ status: "Approved", approvedAt: "2026-12-24T01:00:00Z", contentGenerated: true }, cfg), true);
  assert.equal(isAutoDispatchEligible({ status: "Approved", approvedAt: "2026-12-24T01:00:00Z", contentGenerated: true }, { ...cfg, autoSendApprovedSince: null }), false);
  assert.equal(isAutoDispatchEligible({ status: "Approved", approvedAt: "2026-12-24T01:00:00Z", contentGenerated: true }, { ...cfg, masterAutoSend: false }), false);
});

test("journey caps and delivery stop honour 0=unlimited and owner switches", () => {
  const eff = { maxMessagesPerClient: 4, maxJourneyDays: 90 };
  assert.equal(journeyCapReached({ sentToClient: 4, eff }), "max_messages_per_client");
  assert.equal(journeyCapReached({ sentToClient: 2, firstSentAt: "2026-01-01T00:00:00Z", eff, now: THU_10_RIYADH }), "max_journey_days");
  assert.equal(journeyCapReached({ sentToClient: 99, eff: { maxMessagesPerClient: 0, maxJourneyDays: 0 } }), null);

  const base = { sent: 100, bounceRate: 9, complaintRate: 0 };
  const cfg = {
    stopAutomatedOnHighBounce: true, bounceRateMaxPct: 5, bounceRateMinSent: 50,
    stopAutomatedOnHighComplaints: false, complaintRateMaxPct: 0.3,
  };
  assert.equal(deliveryStopReason({ ...base, cfg: { ...cfg, stopAutomatedOnHighBounce: false } }), null);
  assert.equal(deliveryStopReason({ ...base, cfg }), "health_bounce_stop");
  assert.equal(deliveryStopReason({ sent: 5, bounceRate: 50, complaintRate: 0, cfg }), null);
  assert.equal(deliveryStopReason({ sent: 100, bounceRate: 5, complaintRate: 0, cfg }), null);
  assert.equal(
    deliveryStopReason({ sent: 1000, bounceRate: 0, complaintRate: 0.3, cfg: { ...cfg, stopAutomatedOnHighComplaints: true } }),
    "health_complaint_stop",
  );
});

test("bulk approved-only and one-per-company are configurable", () => {
  const candidates = [
    { id: "1", status: "Draft", contentGenerated: true, companyId: "a" },
    { id: "2", status: "Approved", contentGenerated: true, companyId: "a" },
    { id: "3", status: "Approved", contentGenerated: true, companyId: "a" },
  ];
  const strict = selectBulkBatch(candidates, 20, THU_10_RIYADH, { approvedOnly: true, onePerCompany: true });
  assert.deepEqual(strict.selected.map((s) => s.id), ["2"]);
  assert.deepEqual(strict.held.map((h) => h.reason), ["not_approved", "one_per_company_per_batch"]);

  const loose = selectBulkBatch(candidates, 20, THU_10_RIYADH, { approvedOnly: false, onePerCompany: false });
  assert.equal(loose.selected.length, 3);
});

test("status sentence covers the main scenarios in plain Arabic", () => {
  const base = {
    masterAutoSend: true, providerReady: true, windowOpen: true,
    windowChangeLabel: "الخميس 17:00", sentToday: 3, dailyCap: 20,
    capFull: false, needsDecision: 0, nextLabel: null, scheduled: 0,
  };
  assert.match(buildStatusSentence({ ...base, campaignStatus: "Paused", scheduled: 4 }).sentence, /موقفة/);
  assert.match(buildStatusSentence({ ...base, sendingPaused: true }).sentence, /موقف مؤقتاً/);
  assert.match(buildStatusSentence({ ...base, campaignMode: "ResearchOnly" }).sentence, /بحث بس، بدون رسائل/);
  assert.match(buildStatusSentence({ ...base, masterAutoSend: false }).sentence, /المفتاح الرئيسي/);
  assert.match(buildStatusSentence({ ...base, capFull: true, sentToday: 20 }).sentence, /اكتمل حد اليوم \(20 من 20\)/);
  assert.match(buildStatusSentence({ ...base, windowOpen: false }).sentence, /برا نافذة الإرسال/);
  assert.match(buildStatusSentence({ ...base, needsDecision: 2 }).sentence, /تحتاج قرارك/);
  assert.match(buildStatusSentence({ ...base, nextLabel: "لـ«شركة» تطلع الخميس 10:30" }).sentence, /الرسالة الجاية/);
  assert.equal(buildStatusSentence({ ...base, providerReady: false }).tone, "blocked");
});

import { sortUnifiedQueue, summarizeResumePlan } from "../src/lib/services/scheduling";

test("unified queue: held decision items first, then planned-time order", () => {
  const items = [
    { kind: "approved" as const, plannedAt: new Date("2026-12-24T09:00:00Z"), id: "a" },
    { kind: "held_step" as const, plannedAt: new Date("2026-12-20T09:00:00Z"), id: "h" },
    { kind: "scheduled_step" as const, plannedAt: new Date("2026-12-24T08:00:00Z"), id: "s" },
    { kind: "retry" as const, plannedAt: new Date("2026-12-24T08:30:00Z"), id: "r" },
    { kind: "time_step" as const, plannedAt: new Date("2026-12-24T08:00:00Z"), id: "t" },
  ];
  assert.deepEqual(sortUnifiedQueue(items).map((i) => i.id), ["h", "s", "t", "r", "a"]);
});

test("resume preview summary spans first to last assignment", () => {
  const summary = summarizeResumePlan({
    assignments: [
      { newDueAt: "2026-12-27T06:03:00Z" },
      { newDueAt: "2026-12-27T06:00:00Z" },
      { newDueAt: "2026-12-28T06:00:00Z" },
    ],
    review: [{}, {}],
  });
  assert.equal(summary.rescheduled, 3);
  assert.equal(summary.review, 2);
  assert.equal(summary.firstAt?.toISOString(), "2026-12-27T06:00:00.000Z");
  assert.equal(summary.lastAt?.toISOString(), "2026-12-28T06:00:00.000Z");
  assert.equal(summarizeResumePlan({ assignments: [], review: [] }).firstAt, null);
});
