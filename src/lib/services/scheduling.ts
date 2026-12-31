/**
 * Scheduling configuration + pure send-time logic (UX Wave 2).
 *
 * One source of truth for every scheduling rule the owner sees in Settings:
 * global defaults live in `Setting.operationLimits` (JSON, extended — the
 * legacy `maxEmailsPerDay` key stays the global daily cap), and a campaign
 * either inherits each value or overrides it via `Campaign.schedulingOverrides`.
 * Everything here is pure (no DB) so the rules are unit-testable; services
 * (emails/journey/live-status) read the config through settings.ts and
 * enforce exactly what this module describes. A setting that is shown in the
 * UI is enforced here or labelled instruction-only in the UI — never fake.
 */
import { riyadhDayStartUtc, riyadhMinutesOfDay, isWithinSendWindow } from "./campaign-gates";

export const SCHEDULING_TIMEZONE = "Asia/Riyadh" as const;

/** Weekday numbers follow JS getUTCDay on the Riyadh-shifted clock: 0=الأحد … 6=السبت. */
export const SEND_DAY_LABELS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] as const;

export type SchedulingConfig = {
  /** Master switch for AUTOMATIC sending (journey auto-send + approved dispatch + retries).
   *  Manual owner sends still work when off. */
  masterAutoSend: boolean;
  timezone: typeof SCHEDULING_TIMEZONE;
  sendDays: number[];
  windowStart: string; // HH:MM Riyadh
  windowEnd: string;
  globalDailyLimit: number; // 0 = sending off entirely
  campaignDailyLimit: number; // default per campaign
  hourlyLimit: number; // global, 0 = no hourly cap
  campaignHourlyLimit: number; // per campaign, 0 = no hourly cap
  spacingMinutes: number; // between automated sends, 0 = none
  cooldownHours: number; // between two sends to same company/opportunity/recipient
  /** Approved messages are dispatched automatically by the minute worker.
   *  Only messages approved at/after autoSendApprovedSince are eligible, so
   *  enabling this never burst-sends a pre-existing approved backlog. */
  autoSendApproved: boolean;
  autoSendApprovedSince: string | null;
  retryMax: number; // temporary provider failures
  retryBackoffMinutes: number; // base; doubles per attempt
  overdueReviewDays: number; // >N days overdue on resume -> human review (held)
  maxMessagesPerClient: number; // journey cap per opportunity, 0 = unlimited
  maxJourneyDays: number; // journey lifetime from first send, 0 = unlimited
  bulkBatchSize: number;
  bulkApprovedOnly: boolean;
  bulkOnePerCompany: boolean;
  autoReplyBehavior: "continue" | "defer";
  autoReplyDeferDays: number;
  /** Stop AUTOMATED sending when too many recent messages bounce. Manual
   *  owner sends are never stopped by this rule. */
  stopAutomatedOnHighBounce: boolean;
  bounceRateWindowDays: number;
  bounceRateMaxPct: number;
  bounceRateMinSent: number;
  /** all = every automated message; new_addresses_only = first automated
   *  message to an address that has never received one successfully.
   *  Follow-ups to already-delivered addresses keep going in the latter. */
  bounceStopScope: "all" | "new_addresses_only";
  stopAutomatedOnHighComplaints: boolean;
  complaintRateMaxPct: number;
  /** Block a recipient domain whose addresses keep bouncing. */
  blockRepeatedBounceDomain: boolean;
  domainBounceWindowDays: number;
  domainBounceMinCount: number;
  domainBounceMinSharePct: number;
};

export const SCHEDULING_DEFAULTS: SchedulingConfig = {
  masterAutoSend: true,
  timezone: SCHEDULING_TIMEZONE,
  sendDays: [0, 1, 2, 3, 4], // الأحد–الخميس (owner-approved review default)
  windowStart: "09:00",
  windowEnd: "17:00",
  globalDailyLimit: 20,
  campaignDailyLimit: 20,
  hourlyLimit: 5,
  campaignHourlyLimit: 5,
  spacingMinutes: 3,
  cooldownHours: 48,
  autoSendApproved: true,
  autoSendApprovedSince: null,
  retryMax: 3,
  retryBackoffMinutes: 15,
  overdueReviewDays: 7,
  maxMessagesPerClient: 4,
  maxJourneyDays: 90,
  bulkBatchSize: 20,
  bulkApprovedOnly: true,
  bulkOnePerCompany: true,
  autoReplyBehavior: "continue",
  autoReplyDeferDays: 3,
  stopAutomatedOnHighBounce: true,
  bounceRateWindowDays: 7,
  bounceRateMaxPct: 5,
  bounceRateMinSent: 50,
  bounceStopScope: "all",
  stopAutomatedOnHighComplaints: false,
  complaintRateMaxPct: 0.3,
  blockRepeatedBounceDomain: true,
  domainBounceWindowDays: 90,
  domainBounceMinCount: 3,
  domainBounceMinSharePct: 50,
};

/** Per-campaign overridable keys. Absent key = inherit the global value. */
export type CampaignSchedulingOverrides = Partial<{
  sendDays: number[];
  windowStart: string;
  windowEnd: string;
  campaignDailyLimit: number;
  campaignHourlyLimit: number;
  spacingMinutes: number;
  cooldownHours: number;
  bulkBatchSize: number;
}>;

export const OVERRIDABLE_KEYS = [
  "sendDays",
  "windowStart",
  "windowEnd",
  "campaignDailyLimit",
  "campaignHourlyLimit",
  "spacingMinutes",
  "cooldownHours",
  "bulkBatchSize",
] as const;
export type OverridableKey = (typeof OVERRIDABLE_KEYS)[number];

export type EffectiveScheduling = SchedulingConfig & {
  sources: Record<OverridableKey, "global" | "custom">;
};

const num = (v: unknown, fallback: number, min = 0, max = 100000): number => {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};
const int = (v: unknown, fallback: number, min = 0, max = 100000) => Math.floor(num(v, fallback, min, max));
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const hhmm = (v: unknown, fallback: string) =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback;
const days = (v: unknown, fallback: number[]): number[] => {
  if (!Array.isArray(v)) return [...fallback];
  const out = [...new Set(v.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  return out.length ? out : [...fallback];
};

/** Parse the global config out of Setting.operationLimits JSON (legacy keys honoured). */
export function parseSchedulingConfig(raw: unknown): SchedulingConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = SCHEDULING_DEFAULTS;
  return {
    masterAutoSend: bool(r.masterAutoSend, d.masterAutoSend),
    timezone: SCHEDULING_TIMEZONE,
    sendDays: days(r.sendDays, d.sendDays),
    windowStart: hhmm(r.windowStart, d.windowStart),
    windowEnd: hhmm(r.windowEnd, d.windowEnd),
    // Legacy key maxEmailsPerDay IS the global daily cap; explicit 0 stays 0.
    globalDailyLimit: int(r.globalDailyLimit ?? r.maxEmailsPerDay, d.globalDailyLimit, 0, 5000),
    campaignDailyLimit: int(r.campaignDailyLimit, d.campaignDailyLimit, 0, 5000),
    hourlyLimit: int(r.hourlyLimit, d.hourlyLimit, 0, 1000),
    campaignHourlyLimit: int(r.campaignHourlyLimit, d.campaignHourlyLimit, 0, 1000),
    spacingMinutes: int(r.spacingMinutes, d.spacingMinutes, 0, 1440),
    cooldownHours: int(r.cooldownHours, d.cooldownHours, 0, 24 * 60),
    autoSendApproved: bool(r.autoSendApproved, d.autoSendApproved),
    autoSendApprovedSince: typeof r.autoSendApprovedSince === "string" && r.autoSendApprovedSince ? r.autoSendApprovedSince : null,
    retryMax: int(r.retryMax, d.retryMax, 0, 10),
    retryBackoffMinutes: int(r.retryBackoffMinutes, d.retryBackoffMinutes, 1, 1440),
    overdueReviewDays: int(r.overdueReviewDays, d.overdueReviewDays, 1, 365),
    maxMessagesPerClient: int(r.maxMessagesPerClient, d.maxMessagesPerClient, 0, 100),
    maxJourneyDays: int(r.maxJourneyDays, d.maxJourneyDays, 0, 3650),
    bulkBatchSize: int(r.bulkBatchSize, d.bulkBatchSize, 1, 500),
    bulkApprovedOnly: bool(r.bulkApprovedOnly, d.bulkApprovedOnly),
    bulkOnePerCompany: bool(r.bulkOnePerCompany, d.bulkOnePerCompany),
    autoReplyBehavior: r.autoReplyBehavior === "defer" ? "defer" : "continue",
    autoReplyDeferDays: int(r.autoReplyDeferDays, d.autoReplyDeferDays, 1, 90),
    // Migration from the two overlapping rules that existed before
    // 2026-12-30: the always-on bounce rule (>5% / 7 days / 50 sent) and
    // the optional all-time health stop. New keys win; legacy thresholds
    // carry over, while the bounce rule stays on unless the owner turns
    // the new switch off in Settings.
    stopAutomatedOnHighBounce: bool(r.stopAutomatedOnHighBounce, d.stopAutomatedOnHighBounce),
    bounceRateWindowDays: int(r.bounceRateWindowDays, d.bounceRateWindowDays, 1, 365),
    bounceRateMaxPct: num(r.bounceRateMaxPct ?? r.bounceStopPct, d.bounceRateMaxPct, 0, 100),
    bounceRateMinSent: int(r.bounceRateMinSent, d.bounceRateMinSent, 1, 100000),
    bounceStopScope: r.bounceStopScope === "new_addresses_only" ? "new_addresses_only" : "all",
    stopAutomatedOnHighComplaints: bool(
      r.stopAutomatedOnHighComplaints,
      bool(r.healthAutoStop, d.stopAutomatedOnHighComplaints),
    ),
    complaintRateMaxPct: num(r.complaintRateMaxPct ?? r.complaintStopPct, d.complaintRateMaxPct, 0, 100),
    blockRepeatedBounceDomain: bool(r.blockRepeatedBounceDomain, d.blockRepeatedBounceDomain),
    domainBounceWindowDays: int(r.domainBounceWindowDays, d.domainBounceWindowDays, 1, 730),
    domainBounceMinCount: int(r.domainBounceMinCount, d.domainBounceMinCount, 1, 1000),
    domainBounceMinSharePct: num(r.domainBounceMinSharePct, d.domainBounceMinSharePct, 0, 100),
  };
}

/** Serialize back into operationLimits, keeping legacy keys in sync. */
export function schedulingConfigToLimits(cfg: SchedulingConfig, prev: Record<string, unknown> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {
    ...prev,
    ...cfg,
    maxEmailsPerDay: cfg.globalDailyLimit, // legacy readers (MCP limits view)
  };
  // The unified delivery-stop settings replace these legacy keys; do not
  // leave stale values behind that a future reader could mistake as live.
  for (const k of ["healthAutoStop", "bounceStopPct", "complaintStopPct", "healthMinSample"]) delete out[k];
  return out;
}

export function parseCampaignOverrides(raw: unknown): CampaignSchedulingOverrides {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: CampaignSchedulingOverrides = {};
  if ("sendDays" in r) out.sendDays = days(r.sendDays, SCHEDULING_DEFAULTS.sendDays);
  if ("windowStart" in r) out.windowStart = hhmm(r.windowStart, SCHEDULING_DEFAULTS.windowStart);
  if ("windowEnd" in r) out.windowEnd = hhmm(r.windowEnd, SCHEDULING_DEFAULTS.windowEnd);
  if ("campaignDailyLimit" in r) out.campaignDailyLimit = int(r.campaignDailyLimit, 20, 0, 5000);
  if ("campaignHourlyLimit" in r) out.campaignHourlyLimit = int(r.campaignHourlyLimit, 5, 0, 1000);
  if ("spacingMinutes" in r) out.spacingMinutes = int(r.spacingMinutes, 3, 0, 1440);
  if ("cooldownHours" in r) out.cooldownHours = int(r.cooldownHours, 48, 0, 24 * 60);
  if ("bulkBatchSize" in r) out.bulkBatchSize = int(r.bulkBatchSize, 20, 1, 500);
  return out;
}

/** Effective values for one campaign + where each overridable value came from. */
export function resolveEffectiveScheduling(
  global: SchedulingConfig,
  overridesRaw: unknown,
): EffectiveScheduling {
  const o = parseCampaignOverrides(overridesRaw);
  const sources = {} as Record<OverridableKey, "global" | "custom">;
  const eff: EffectiveScheduling = { ...global, sendDays: [...global.sendDays], sources };
  for (const k of OVERRIDABLE_KEYS) {
    if (o[k] !== undefined) {
      (eff as any)[k] = Array.isArray(o[k]) ? [...(o[k] as number[])] : o[k];
      sources[k] = "custom";
    } else {
      sources[k] = "global";
    }
  }
  return eff;
}

export function sendDaysLabel(sendDays: number[]): string {
  const sorted = [...sendDays].sort((a, b) => a - b);
  if (sorted.length === 7) return "كل أيام الأسبوع";
  if (sorted.join(",") === "0,1,2,3,4") return "الأحد–الخميس";
  return sorted.map((d) => SEND_DAY_LABELS[d]).join("، ");
}

// ── Window / days (Asia/Riyadh, UTC+3, no DST) ─────────────────────────────

export function riyadhDayOfWeek(now = new Date()): number {
  return new Date(now.getTime() + 3 * 3600000).getUTCDay();
}

export function isSendDay(sendDays: number[], now = new Date()): boolean {
  return sendDays.includes(riyadhDayOfWeek(now));
}

/** Sending is allowed right now: an allowed day AND inside the daily window. */
export function isWithinSendSchedule(
  eff: Pick<SchedulingConfig, "sendDays" | "windowStart" | "windowEnd">,
  now = new Date(),
): boolean {
  return isSendDay(eff.sendDays, now) && isWithinSendWindow(eff.windowStart, eff.windowEnd, now);
}

function parseHHMM(v: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 9 * 60;
}

/** Next moment the schedule opens (allowed day + window start). Returns `from`
 *  itself when already inside. Searches up to 8 days ahead. */
export function nextScheduleOpen(
  eff: Pick<SchedulingConfig, "sendDays" | "windowStart" | "windowEnd">,
  from = new Date(),
): Date {
  if (isWithinSendSchedule(eff, from)) return from;
  const startMin = parseHHMM(eff.windowStart);
  for (let i = 0; i < 9; i++) {
    const dayStart = riyadhDayStartUtc(new Date(from.getTime() + i * 86400000));
    const candidate = new Date(dayStart.getTime() + startMin * 60000);
    if (candidate.getTime() > from.getTime() && isSendDay(eff.sendDays, candidate)) return candidate;
  }
  return new Date(from.getTime() + 86400000);
}

/** When the current open/closed state flips: window end today when open,
 *  next opening when closed. */
export function scheduleChangeAt(
  eff: Pick<SchedulingConfig, "sendDays" | "windowStart" | "windowEnd">,
  now = new Date(),
): { open: boolean; changeAt: Date } {
  if (!isWithinSendSchedule(eff, now)) return { open: false, changeAt: nextScheduleOpen(eff, now) };
  const endMin = parseHHMM(eff.windowEnd);
  const startMin = parseHHMM(eff.windowStart);
  const dayStart = riyadhDayStartUtc(now);
  let changeAt = new Date(dayStart.getTime() + endMin * 60000);
  if (endMin <= startMin) changeAt = new Date(changeAt.getTime() + 86400000); // overnight window
  if (changeAt.getTime() <= now.getTime()) changeAt = new Date(changeAt.getTime() + 86400000);
  return { open: true, changeAt };
}

/** Why sending is closed right now (null when open). */
export function closedReason(
  eff: Pick<SchedulingConfig, "sendDays" | "windowStart" | "windowEnd">,
  now = new Date(),
): "outside_send_days" | "outside_send_window" | null {
  if (!isSendDay(eff.sendDays, now)) return "outside_send_days";
  if (!isWithinSendWindow(eff.windowStart, eff.windowEnd, now)) return "outside_send_window";
  return null;
}

// ── The send-time equation ─────────────────────────────────────────────────

export const SEND_TIME_EQUATION =
  "موعد الإرسال = الأبعد بين: موعد استحقاق الخطوة، وآخر رسالة لنفس العميل المحتمل + فترة الانتظار، ونبدأ الإرسال من التالية في يوم مسموح، ودور الحد اليومي/الساعي، وآخر إرسال آلي + التباعد.";

export type PlannedSend = { at: Date; deferReason: string | null };

/** Earliest moment a queued item may actually go out, and which constraint
 *  pushed it there (null = due now). Caps/spacing are passed as ready-times
 *  computed by the caller from live counts. */
export function plannedSendAt(input: {
  dueAt?: Date | string | null;
  cooldownUntil?: Date | string | null;
  capReadyAt?: Date | string | null;
  spacingReadyAt?: Date | string | null;
  eff: Pick<SchedulingConfig, "sendDays" | "windowStart" | "windowEnd">;
  now?: Date;
}): PlannedSend {
  const now = input.now ?? new Date();
  const constraints: Array<{ at: number; reason: string }> = [{ at: now.getTime(), reason: "" }];
  // Invalid dates are ignored, never propagated: a NaN plannedAt crashes
  // Intl formatting at render and takes the whole section/page down.
  const push = (v: Date | string | null | undefined, reason: string) => {
    if (!v) return;
    const t = new Date(v).getTime();
    if (Number.isFinite(t)) constraints.push({ at: t, reason });
  };
  push(input.dueAt, "held_until");
  push(input.cooldownUntil, "cooldown");
  push(input.capReadyAt, "cap");
  push(input.spacingReadyAt, "spacing");
  const binding = constraints.reduce((a, b) => (b.at > a.at ? b : a));
  const raw = new Date(Math.max(binding.at, now.getTime()));
  const at = nextScheduleOpen(input.eff, raw);
  let deferReason: string | null = null;
  if (at.getTime() > now.getTime()) {
    if (at.getTime() > raw.getTime()) deferReason = closedReason(input.eff, raw) ?? "outside_send_window";
    else if (binding.reason && binding.reason !== "held_until") deferReason = binding.reason;
    else if (binding.reason === "held_until") deferReason = "held_until";
  }
  return { at, deferReason };
}

/** When caps free up: tomorrow's opening when a daily cap is full, next hour
 *  when an hourly cap is full. Null when no cap blocks. */
export function capReadyAt(input: {
  sentTodayGlobal: number;
  sentTodayCampaign?: number;
  sentThisHourGlobal: number;
  sentThisHourCampaign?: number;
  eff: SchedulingConfig;
  now?: Date;
}): { at: Date; reason: string } | null {
  const now = input.now ?? new Date();
  const { eff } = input;
  const dailyFull =
    (eff.globalDailyLimit >= 0 && input.sentTodayGlobal >= eff.globalDailyLimit) ||
    (input.sentTodayCampaign !== undefined && input.sentTodayCampaign >= eff.campaignDailyLimit);
  if (dailyFull) {
    const tomorrow = new Date(riyadhDayStartUtc(now).getTime() + 86400000 + 60000);
    return { at: nextScheduleOpen(eff, tomorrow), reason: "daily_limit" };
  }
  const hourlyFull =
    (eff.hourlyLimit > 0 && input.sentThisHourGlobal >= eff.hourlyLimit) ||
    (eff.campaignHourlyLimit > 0 &&
      input.sentThisHourCampaign !== undefined &&
      input.sentThisHourCampaign >= eff.campaignHourlyLimit);
  if (hourlyFull) {
    const nextHour = new Date(now.getTime() + (60 - (now.getUTCMinutes() % 60)) * 60000 - now.getUTCSeconds() * 1000);
    return { at: nextScheduleOpen(eff, nextHour), reason: "hourly_limit" };
  }
  return null;
}

/** Retry backoff for temporary provider failures: base × 2^(attempt-1). */
export function retryDelayMinutes(attempt: number, baseMinutes: number): number {
  return baseMinutes * Math.pow(2, Math.max(0, attempt - 1));
}

/** Is an approved message eligible for automatic dispatch? The since-gate
 *  prevents a pre-existing approved backlog from bursting out on enable. */
export function isAutoDispatchEligible(
  msg: {
    status: string; approvedAt?: Date | string | null; contentGenerated?: boolean;
    requeueCount?: number | null; failureKind?: string | null; sentAt?: Date | string | null;
  },
  cfg: Pick<SchedulingConfig, "masterAutoSend" | "autoSendApproved" | "autoSendApprovedSince">,
): boolean {
  if (!cfg.masterAutoSend || !cfg.autoSendApproved) return false;
  if (msg.status !== "Approved" || msg.contentGenerated === false) return false;
  // Explicit structural-failure requeue (owner decision, message never
  // left) bypasses the since-gate only — caps/window/spacing still apply.
  if ((msg.requeueCount ?? 0) > 0 && msg.failureKind === "structural" && !msg.sentAt) return true;
  if (!cfg.autoSendApprovedSince || !msg.approvedAt) return false;
  return new Date(msg.approvedAt).getTime() >= new Date(cfg.autoSendApprovedSince).getTime();
}

/** Journey lifetime/count caps. 0 = unlimited. */
export function journeyCapReached(input: {
  sentToClient: number;
  firstSentAt?: Date | string | null;
  eff: Pick<SchedulingConfig, "maxMessagesPerClient" | "maxJourneyDays">;
  now?: Date;
}): "max_messages_per_client" | "max_journey_days" | null {
  const now = input.now ?? new Date();
  if (input.eff.maxMessagesPerClient > 0 && input.sentToClient >= input.eff.maxMessagesPerClient) {
    return "max_messages_per_client";
  }
  if (input.eff.maxJourneyDays > 0 && input.firstSentAt) {
    if (now.getTime() - new Date(input.firstSentAt).getTime() > input.eff.maxJourneyDays * 86400000) {
      return "max_journey_days";
    }
  }
  return null;
}

export type DeliveryStopConfig = Pick<
  SchedulingConfig,
  | "stopAutomatedOnHighBounce"
  | "bounceRateMaxPct"
  | "bounceRateMinSent"
  | "stopAutomatedOnHighComplaints"
  | "complaintRateMaxPct"
>;

/** One plain rule for stopping automated sending when delivery results get
 *  dangerous. Bounce stops only ABOVE the chosen percentage (exactly at the
 *  limit still sends, matching the rule the owner already had); complaints
 *  stop when they reach the chosen percentage. Nothing stops before the
 *  minimum number of sent messages, so a tiny sample cannot mislead. */
export function deliveryStopReason(input: {
  sent: number;
  bounceRate: number;
  complaintRate: number;
  cfg: DeliveryStopConfig;
}): "health_bounce_stop" | "health_complaint_stop" | null {
  if (input.sent < input.cfg.bounceRateMinSent) return null;
  if (input.cfg.stopAutomatedOnHighBounce && input.bounceRate > input.cfg.bounceRateMaxPct) {
    return "health_bounce_stop";
  }
  if (input.cfg.stopAutomatedOnHighComplaints && input.complaintRate >= input.cfg.complaintRateMaxPct) {
    return "health_complaint_stop";
  }
  return null;
}

/** @deprecated Use deliveryStopReason. Kept so older imports fail loudly at
 *  type-check time if they still pass the removed legacy fields. */
export const healthStopReason = deliveryStopReason;

export type SentenceInput = {
  campaignStatus?: string | null;
  campaignMode?: string | null;
  sendingPaused?: boolean;
  masterAutoSend: boolean;
  providerReady: boolean;
  windowOpen: boolean;
  windowChangeLabel: string;
  sentToday: number;
  dailyCap: number;
  capFull: boolean;
  needsDecision: number;
  nextLabel: string | null; // "«العميل المحتمل» — اليوم 10:30"
  scheduled: number;
};

/** Plain Arabic state sentence — one per scenario, no jargon, live numbers. */
export function buildStatusSentence(i: SentenceInput): { sentence: string; tone: "ok" | "warn" | "blocked" | "idle" } {
  if (!i.providerReady) {
    return { sentence: "مزود البريد مو مهيأ: المسودات والاعتماد شغالة، بس ما تطلع رسالة لين يتهيأ المزود.", tone: "blocked" };
  }
  if (i.campaignStatus === "Paused" || i.campaignStatus === "Archived") {
    return {
      sentence: `الحملة موقفة: ما يطلع شي منها، والمجدول محجوز مكانه (${i.scheduled}) والتتبع شغال. الاستئناف يعيد الجدولة من لحظته بدون دفعة وحدة.`,
      tone: "blocked",
    };
  }
  if (i.sendingPaused) {
    return {
      sentence: `إرسال الحملة موقف مؤقتاً: البحث والتتبع شغالين، والمجدول محجوز (${i.scheduled}) لين تشغّل الإرسال.`,
      tone: "blocked",
    };
  }
  if (i.campaignMode === "ResearchOnly") {
    return { sentence: "هذي الحملة بحث بس، بدون رسائل: نجمع العملاء المحتملين ونجهز الفرص، وما نرسل شيء.", tone: "idle" };
  }
  if (!i.masterAutoSend) {
    return {
      sentence: "الإرسال الآلي موقف من المفتاح الرئيسي في الإعدادات: ما يطلع شي تلقائي، والإرسال اليدوي من الطابور شغال.",
      tone: "warn",
    };
  }
  if (i.capFull) {
    return {
      sentence: `اكتمل حد اليوم (${i.sentToday} من ${i.dailyCap}): الباقي ينتظر ويطلع من بكرة داخل النافذة، بدون ما يضيع ترتيبه.`,
      tone: "warn",
    };
  }
  if (!i.windowOpen) {
    return {
      sentence: i.nextLabel
        ? `برا نافذة الإرسال الحين. الرسالة الجاية ${i.nextLabel} (توقيت الرياض)، وأرسلنا اليوم ${i.sentToday} من ${i.dailyCap}.`
        : `برا نافذة الإرسال الحين، وتفتح ${i.windowChangeLabel} (توقيت الرياض). أرسلنا اليوم ${i.sentToday} من ${i.dailyCap}.`,
      tone: "idle",
    };
  }
  if (i.nextLabel) {
    return {
      sentence: `شغال داخل النافذة: الرسالة الجاية ${i.nextLabel}، وأرسلنا اليوم ${i.sentToday} من ${i.dailyCap}.${i.needsDecision ? ` وعندك ${i.needsDecision} تحتاج قرارك.` : ""}`,
      tone: "ok",
    };
  }
  if (i.needsDecision > 0) {
    return { sentence: `ما فيه إرسال مجدول الحين، وعندك ${i.needsDecision} تحتاج قرارك في الطابور.`, tone: "warn" };
  }
  return { sentence: `ما فيه شي مجدول الحين ولا شي يحتاج قرارك. أرسلنا اليوم ${i.sentToday} من ${i.dailyCap}.`, tone: "idle" };
}


export { riyadhMinutesOfDay };

// ── Unified queue ordering (Wave 3) ────────────────────────────────────────

export type UnifiedQueueKind = "held_step" | "scheduled_step" | "time_step" | "approved" | "retry" | "structural_failure";

export const UNIFIED_KIND_LABEL: Record<UnifiedQueueKind, string> = {
  held_step: "واقفة — تحتاج قرارك",
  scheduled_step: "خطوة مجدولة",
  time_step: "خطوة مستحقة",
  approved: "معتمدة",
  retry: "إعادة محاولة",
  structural_failure: "فشل بنيوي — يحتاج إعادة إدراج",
};

/** One queue, one order: items needing an owner decision first (held steps),
 *  then everything else by planned send time. Stable for equal times. */
export function sortUnifiedQueue<T extends { kind: UnifiedQueueKind; plannedAt: Date | string }>(items: T[]): T[] {
  return items
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const da = a.item.kind === "held_step" || a.item.kind === "structural_failure" ? 0 : 1;
      const db = b.item.kind === "held_step" || b.item.kind === "structural_failure" ? 0 : 1;
      if (da !== db) return da - db;
      const t = new Date(a.item.plannedAt).getTime() - new Date(b.item.plannedAt).getTime();
      return t !== 0 ? t : a.idx - b.idx;
    })
    .map((x) => x.item);
}

/** Resume preview summary from a reschedule plan: how many go where, and the
 *  span they will be spread over — shown before the owner confirms resume. */
export function summarizeResumePlan(plan: {
  assignments: Array<{ newDueAt: Date | string }>;
  review: Array<unknown>;
}): { rescheduled: number; review: number; firstAt: Date | null; lastAt: Date | null } {
  const times = plan.assignments.map((a) => new Date(a.newDueAt).getTime()).sort((a, b) => a - b);
  return {
    rescheduled: plan.assignments.length,
    review: plan.review.length,
    firstAt: times.length ? new Date(times[0]) : null,
    lastAt: times.length ? new Date(times[times.length - 1]) : null,
  };
}

// ── Governing layer (live audit 2026-12-29) ────────────────────────────────
// The dispatcher status showed ONLY the global layer (300/day, 09:00–17:00,
// Sun–Thu) beside the owner's campaign limits (100/day, 20/hr, 07:00–15:00,
// all days) and read as a contradiction. Enforcement (emails.ts send guard +
// capReadyAt) checks BOTH layers: global daily/hourly caps AND the campaign's
// effective daily/hourly caps — the narrower wins, so a wider global ceiling
// can never push a campaign past its own limits. Window/days/spacing come
// from the campaign's effective values (its override replaces the global
// default; the global window is a default for campaigns without an override,
// not an intersection). These helpers name that governing layer explicitly.

export type EffectiveCaps = {
  /** min(globalDailyLimit, campaignDailyLimit) — the cap that actually binds. */
  dailyCap: number;
  dailyGovernedBy: "campaign" | "global" | "equal";
  /** min of the positive hourly caps; 0 = no hourly cap on either layer. */
  hourlyCap: number;
  hourlyGovernedBy: "campaign" | "global" | "equal" | "none";
};

export function effectiveCaps(
  global: Pick<SchedulingConfig, "globalDailyLimit" | "hourlyLimit">,
  eff: Pick<SchedulingConfig, "campaignDailyLimit" | "campaignHourlyLimit">,
): EffectiveCaps {
  const dailyCap = Math.min(global.globalDailyLimit, eff.campaignDailyLimit);
  const dailyGovernedBy =
    eff.campaignDailyLimit < global.globalDailyLimit ? "campaign"
    : global.globalDailyLimit < eff.campaignDailyLimit ? "global" : "equal";
  const hourly = [global.hourlyLimit, eff.campaignHourlyLimit].filter((n) => n > 0);
  const hourlyCap = hourly.length ? Math.min(...hourly) : 0;
  const hourlyGovernedBy =
    hourlyCap === 0 ? "none"
    : eff.campaignHourlyLimit === hourlyCap && global.hourlyLimit === hourlyCap ? "equal"
    : eff.campaignHourlyLimit === hourlyCap ? "campaign" : "global";
  return { dailyCap, dailyGovernedBy, hourlyCap, hourlyGovernedBy };
}

export const GOVERNING_LAYER_AR =
  "الطبقة الحاكمة: حدود الحملة الفعلية (تخصيص الحملة أو ما ترثه) مع السقف العام — الأضيق يفوز دائماً في الحد اليومي/الساعي، فالسقف العام الأوسع ما يوسّع حدود أي حملة. النافذة والأيام والتباعد من قيم الحملة الفعلية؛ قيم العام افتراضيات للحملات بلا تخصيص وسقف أمان إجمالي، مو حدود الحملة نفسها.";

/** Dispatcher state sentence: master switch AND the delivery stop rule.
 *  Saying «شغال» while automated sending is stopped for high bounces was
 *  the live contradiction (2026-12-29: 7-day bounce 8% > 5%). */
export function dispatcherStateAr(input: {
  masterAutoSend: boolean;
  windowStart: string;
  windowEnd: string;
  globalDailyLimit: number;
  bounceGuard?: {
    blocked: boolean;
    scope?: "all" | "new_addresses_only";
    reasonAr: string | null;
    nextStepAr: string | null;
  } | null;
}): string {
  if (!input.masterAutoSend) {
    return "الإرسال التلقائي واقف: المفتاح الرئيسي مقفل — ما تطلع رسائل تلقائياً، والإرسال اليدوي بقرار المالك لسا يشتغل.";
  }
  const base = `المفتاح الرئيسي شغال: الإرسال التلقائي مفعّل ضمن نافذة كل حملة الفعلية وحدودها (الأضيق يفوز)، والسقف العام ${input.globalDailyLimit}/يوم ونافذته الافتراضية ${input.windowStart}–${input.windowEnd} بتوقيت الرياض للحملات بلا تخصيص.`;
  if (input.bounceGuard?.blocked) {
    const scope = input.bounceGuard.scope === "new_addresses_only"
      ? "المتابعات للعناوين اللي وصلتها رسالة قبل تستمر، والإرسال اليدوي بقرارك يستمر."
      : "الإرسال اليدوي بقرارك يستمر.";
    return `${base} لكن ${input.bounceGuard.reasonAr ?? "أوقفنا الإرسال التلقائي مؤقتاً لأن نسبة الرسائل المرتدة تجاوزت الحد اللي اخترته في الإعدادات."}${input.bounceGuard.nextStepAr ? ` الخطوة التالية: ${input.bounceGuard.nextStepAr}` : ""} ${scope}`;
  }
  return base;
}
