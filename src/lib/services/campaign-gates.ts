/**
 * Campaign gates — the single, pure decision layer for the three guarantees:
 *
 *  A) Send gate:   a message leaves only when, AT SEND TIME, the campaign is
 *                  active, the content was actually generated (not a template
 *                  placeholder), the message is approved, and the recipient
 *                  is not suppressed.
 *  B) Stop gate:   a stopped (Paused/Archived) campaign accepts no new work:
 *                  no drafts, no opportunity/company search-add, no content
 *                  generation, no approval, no sending, no follow-ups.
 *  C) Resume gate: resuming never burst-sends the queue; only generated +
 *                  approved + not-suppressed messages enter the sending
 *                  window under the daily limit. Templates stay drafts.
 *
 * Pure functions only (no DB) so every rule is unit-testable. Services call
 * these; the DB flag `EmailMessage.contentGenerated` is the source of truth
 * at send time — placeholder text detection is used once, at write/migration
 * time, to set that flag, never as the send-time check itself.
 */

export type CampaignStatusLike = string | null | undefined;

/** A campaign is "stopped" when the owner paused or archived it. Draft is
 *  preparation (work allowed, sending blocked by eligibility), Active is live. */
export function isCampaignStopped(status: CampaignStatusLike): boolean {
  return status === "Paused" || status === "Archived";
}

export const CAMPAIGN_STOPPED_ERROR =
  "campaign_stopped: الحملة موقفة — لا تُنشأ مسودات ولا يُبحث عن فرص ولا يُولَّد محتوى ولا تُرسل رسائل حتى تُستأنف الحملة.";

/** Throw the structured stop-gate error when the campaign is stopped. */
export function assertCampaignNotStopped(status: CampaignStatusLike): void {
  if (isCampaignStopped(status)) throw new Error(CAMPAIGN_STOPPED_ERROR);
}

/**
 * Markers of a template placeholder draft: text an agent left meaning
 * "content not generated yet — rewrite before sending". Used at write time
 * and in the backfill migration to set contentGenerated=false.
 */
export const PLACEHOLDER_MARKERS = [
  "لا تُرسل بهذا النص",
  "لا ترسل بهذا النص",
  "لا تُرسل كما هي",
  "يجب أن يعيد Claude كتابة",
  "يجب إعادة كتابة هذه الرسالة",
  "أعد كتابة هذه الرسالة قبل الإرسال",
  "مسودة مؤقتة — بانتظار التوليد",
  "محتوى غير مولّد",
  "content not generated",
  "placeholder — rewrite before sending",
  "do not send as-is",
] as const;

export function isPlaceholderBody(body: string | null | undefined): boolean {
  const text = (body ?? "").trim();
  if (!text) return true; // an empty body is by definition not generated content
  const lower = text.toLowerCase();
  return PLACEHOLDER_MARKERS.some((m) => lower.includes(m.toLowerCase()));
}

/** Resolve the contentGenerated flag for a write: explicit value wins,
 *  otherwise placeholder/empty bodies are not generated, real bodies are. */
export function resolveContentGenerated(
  body: string | null | undefined,
  explicit?: boolean,
): boolean {
  if (typeof explicit === "boolean") return explicit && !isPlaceholderBody(body);
  return !isPlaceholderBody(body);
}

export type SendGateInput = {
  status: string; // EmailStatus
  contentGenerated: boolean;
  campaignStatus?: CampaignStatusLike;
  campaignSendingPaused?: boolean;
  suppressed?: boolean;
};

export type SendGateResult = { ok: boolean; reasons: string[] };

/** Gate A — every condition that must hold at send time. */
export function evaluateSendGate(input: SendGateInput): SendGateResult {
  const reasons: string[] = [];
  if (input.status !== "Approved") reasons.push("not_approved");
  if (!input.contentGenerated) reasons.push("content_not_generated");
  if (isCampaignStopped(input.campaignStatus) || input.campaignStatus === "Draft" || input.campaignSendingPaused) {
    reasons.push("campaign_paused");
  }
  if (input.suppressed) reasons.push("suppressed");
  return { ok: reasons.length === 0, reasons };
}

export type ResumeCandidate = {
  id: string;
  status: string;
  contentGenerated: boolean;
  suppressed?: boolean;
};

export type ResumeSelection = {
  /** Generated + approved + not suppressed, capped by the remaining limit. */
  sendable: ResumeCandidate[];
  /** Held back, with the reason each one stays in the queue. */
  held: Array<{ id: string; reason: string }>;
};

/** Gate C — what a resume may send: never templates, never suppressed,
 *  never more than the remaining daily allowance. */
export function selectResumeQueue(
  candidates: ResumeCandidate[],
  remainingDailyAllowance: number,
): ResumeSelection {
  const sendable: ResumeCandidate[] = [];
  const held: Array<{ id: string; reason: string }> = [];
  for (const c of candidates) {
    if (!c.contentGenerated) {
      held.push({ id: c.id, reason: "content_not_generated" });
    } else if (c.suppressed) {
      held.push({ id: c.id, reason: "suppressed" });
    } else if (c.status !== "Approved") {
      held.push({ id: c.id, reason: "not_approved" });
    } else if (sendable.length >= Math.max(0, remainingDailyAllowance)) {
      held.push({ id: c.id, reason: "daily_limit" });
    } else {
      sendable.push(c);
    }
  }
  return { sendable, held };
}

// ── Journey sequencing / cooldown / window / holds (2026-12-24) ─────────────

export const COOLDOWN_HOURS = 48;
export const HOLD_REASON_AR: Record<string, string> = {
  cooldown_48h: "لسا ما مرت 48 ساعة على آخر رسالة لنفس العميل المحتمل",
  outside_send_window: "برا وقت الإرسال بتوقيت الرياض",
  closing_held: "رسالة أخيرة تنتظر موعدها بعد المتابعة",
  held_until: "واقفة لين يجي موعدها",
  campaign_paused: "الحملة موقوفة أو إرسالها واقف",
  campaign_research_only: "هذي الحملة بحث بس، بدون رسائل",
  suppressed: "العنوان في الممنوعين من المراسلة",
  content_not_generated: "لسا ما انكتب نصها",
  not_approved: "لسا ما اعتمدتها",
  journey_stopped: "وقفت المتابعة وسبب التوقف مو مسجل",
  journey_stopped_replied: "وقفت المتابعة لأن العميل رد علينا",
  journey_stopped_bounced: "وقفت المتابعة لأن رسالتنا ارتدت وما وصلت",
  journey_stopped_complained: "وقفت المتابعة لأن العميل اشتكى على الرسالة",
  journey_stopped_unsubscribed: "وقفت المتابعة لأن العميل ألغى الاشتراك",
  journey_stopped_suppressed: "وقفت المتابعة لأن العنوان صار في الممنوعين من المراسلة",
  human_review_overdue: "تأخرت أكثر من 7 أيام وتحتاج تراجعها بنفسك",
  daily_limit: "وصلنا حد الإرسال اليوم",
  campaign_daily_limit_reached: "اكتمل الحد اليومي للحملة",
  global_daily_limit_reached: "اكتمل مجموع رسائل الاستهداف اليوم من كل الحملات",
  batch_cap: "ما دخلت دفعة الإرسال هذي، وحدها 20 رسالة",
  one_per_company_per_batch: "رسالة أخرى لنفس العميل المحتمل في نفس الدفعة",
  prior_step_unsent: "رسالة المتابعة اللي قبلها لسا ما طلعت",
  nothing_sent: "لسا ما أرسلنا لهذي الفرصة شيء",
  delay_not_elapsed: "لسا ما خلص وقت الانتظار",
  invalid_email: "بريد المستلم غلط",
  outreach_stopped: "أنت وقفت التواصل مع هالعميل المحتمل",
  duplicate_message: "أرسلنا نفس الرسالة لهالشخص قبل",
  provider_not_configured: "مزود البريد ما انضبط للحين",
  no_from_address: "ما حددنا بريد الإرسال",
  ineligible: "ما نقدر نكلم هالعنوان الحين",
  followup_disabled: "المتابعة متوقفة في إعدادات الحملة",
  deferred_by_owner: "مؤجلة بقرارك",
  outside_send_days: "اليوم مو من أيام الإرسال",
  hourly_limit_reached: "اكتمل الحد الساعي العام",
  campaign_hourly_limit_reached: "اكتمل الحد الساعي للحملة",
  hourly_limit: "اكتمل الحد الساعي",
  send_spacing: "لسا ما مر الوقت المطلوب بين الرسائل",
  spacing: "لسا ما مر الوقت المطلوب بين الرسائل",
  cooldown: "لسا ما مر وقت الانتظار بعد آخر رسالة لنفس العميل المحتمل",
  cap: "وصلنا حد الإرسال لليوم أو الساعة",
  auto_send_disabled: "الإرسال التلقائي واقف من المفتاح الرئيسي في الإعدادات",
  temporary_failure: "فشل الإرسال مؤقتاً، وبنعيد المحاولة",
  max_messages_per_client: "وصلنا أقصى عدد رسائل لهذا العميل",
  max_journey_days: "طالت المتابعة أكثر من المدة المسموحة",
  health_bounce_stop: "وقفنا الإرسال لأن نسبة الارتداد وصلت الحد",
  health_complaint_stop: "وقفنا الإرسال لأن نسبة الشكاوى وصلت الحد",
  // Pre-send recipient gate (2026-12-29) — address-level blocks.
  suppressed_domain: "نطاق المستلم كله في قائمة الممنوعين من المراسلة",
  recipient_bounced_before: "هذا العنوان ارتدّ من قبل — صندوقه غير موجود أو يرفض الاستقبال",
  recipient_complained_before: "هذا العنوان اشتكى علينا كرسائل مزعجة من قبل",
  domain_bounce_blocked: "نطاق المستلم يرتدّ بشكل متكرر — حظرناه مؤقتاً لحماية سمعة الإرسال",
  domain_nxdomain: "نطاق المستلم غير موجود أصلاً — العنوان مكتوب غلط أو النطاق منتهي",
  bounce_guard_stop: "أوقفنا الإرسال التلقائي مؤقتاً لأن نسبة الرسائل المرتدة تجاوزت الحد اللي اخترته في الإعدادات",
  structural_failure: "فشل بنيوي عند مزود البريد (نطاق غير موثق/مفتاح/حساب) — الرسالة ما طلعت وتنتظر إعادة إدراج بعد إصلاح السبب",
  recipient_invalid: "المزود رفض عنوان المستلم نفسه كغير صالح",
};

/** Address-level gate holds: the message stays held (never re-attempted by
 *  the dispatcher every tick) until the owner fixes the address and
 *  releases it — and the gate re-checks at send time either way. */
export const GATE_HOLD_REASONS = [
  "invalid_email",
  "suppressed",
  "suppressed_domain",
  "recipient_bounced_before",
  "recipient_complained_before",
  "domain_bounce_blocked",
  "domain_nxdomain",
] as const;

export function isGateHold(code: string | null | undefined): boolean {
  return (GATE_HOLD_REASONS as readonly string[]).includes(code ?? "");
}

/** Arabic label for any hold/block reason code — never leak raw English codes
 *  to the owner UI. Unknown codes get an honest generic Arabic label. */
export function holdReasonAr(code: string | null | undefined): string {
  if (!code) return "واقفة وسببها مو مسجل";
  return HOLD_REASON_AR[code] ?? "واقفة — شوف تفاصيل الرسالة";
}

/** Exact journey-stop kinds (owner 2026-12-27: the card must say WHICH event
 *  stopped the follow-up — replied, bounced, complained or unsubscribed —
 *  never the generic list). The gate value stays journey_stopped-prefixed and
 *  every held/lane check enumerates these codes, so exactness cannot make a
 *  stopped draft sendable. Legacy generic rows are backfilled by migration
 *  from the opportunity's actual events. */
export const JOURNEY_STOPPED_HOLD_REASONS = [
  "journey_stopped",
  "journey_stopped_replied",
  "journey_stopped_bounced",
  "journey_stopped_complained",
  "journey_stopped_unsubscribed",
  "journey_stopped_suppressed",
] as const;

export function isJourneyStoppedHold(code: string | null | undefined): boolean {
  return (JOURNEY_STOPPED_HOLD_REASONS as readonly string[]).includes(code ?? "");
}

/** Map a stop event (Arabic reason from stopJourney callers, Resend event
 *  type, or suppression reason) to its exact hold code. Unknown stays the
 *  honest generic code — never guessed. */
export function journeyStopHoldReason(reason: string | null | undefined): string {
  const r = (reason ?? "").trim();
  if (isJourneyStoppedHold(r)) return r;
  if (/رد/.test(r)) return "journey_stopped_replied";
  if (/ارتداد|bounced/i.test(r)) return "journey_stopped_bounced";
  if (/شكوى|complained/i.test(r)) return "journey_stopped_complained";
  if (/إلغاء اشتراك|unsubscribe/i.test(r)) return "journey_stopped_unsubscribed";
  if (/منع|manual|suppres/i.test(r)) return "journey_stopped_suppressed";
  return "journey_stopped";
}

/** Hold reasons the owner may release manually from the queue (decision list).
 *  journey_stopped is NOT releasable: it means the customer replied / bounced /
 *  complained / unsubscribed, so releasing could re-contact them. */
export const RELEASABLE_HOLD_REASONS = ["closing_held", "human_review_overdue", "deferred_by_owner", ...GATE_HOLD_REASONS] as const;

export function canReleaseHold(input: { status?: string; sendHoldReason?: string | null }): boolean {
  return (
    (input.status === "Draft" || input.status === "Approved") &&
    (RELEASABLE_HOLD_REASONS as readonly string[]).includes(input.sendHoldReason ?? "")
  );
}

/** Sending is blocked when the campaign is not Active or its sending switch
 *  is off. Single definition for stop/resume transitions everywhere. */
export function isSendingBlocked(c?: { status?: string | null; sendingPaused?: boolean | null } | null): boolean {
  if (!c) return false;
  return !!c.sendingPaused || c.status !== "Active";
}

/** A resume transition: was blocked, now fully unblocked (Active AND the
 *  sendingPaused switch off). Every resume path — status toggle, edit form,
 *  MCP upsert, sendingPaused switch — must run the same rescheduling when
 *  this is true, and must not reschedule while still blocked. */
export function isResumeTransition(
  before: { status?: string | null; sendingPaused?: boolean | null } | null | undefined,
  after: { status?: string | null; sendingPaused?: boolean | null } | null | undefined,
): boolean {
  return !!before && isSendingBlocked(before) && !isSendingBlocked(after);
}

/** followupEnabled is enforced, not decorative: follow-ups run only when the
 *  campaign switch is on AND the journey itself is enabled with steps. */
export function isFollowupEnabled(campaign?: { followupEnabled?: boolean | null } | null, journeyEnabled?: boolean): boolean {
  return campaign?.followupEnabled !== false && !!journeyEnabled;
}

/** Parse a daily limit preserving an explicit 0 (= sending off). The old
 *  `Number(x) || 20` silently turned an owner's 0 back into 20. */
export function parseDailyLimit(value: unknown, fallback = 20): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.floor(n));
}

/** A draft is held while its holdUntil is still in the future. A closing
 *  hold whose due date has passed is no longer held — it becomes a decision
 *  item for the owner (approve / edit / reject), it does not stay buried
 *  forever. journey_stopped and human_review_overdue stay held until a human
 *  clears them (review via the release action; journey_stopped never). */
export function isHeld(input: { sendHoldReason?: string | null; holdUntil?: Date | string | null }, now = new Date()): boolean {
  // journey_stopped / human_review_overdue never expire on a stale holdUntil:
  // a reply-stopped closing must not become sendable when its old due passes.
  if (isJourneyStoppedHold(input.sendHoldReason) || input.sendHoldReason === "human_review_overdue") return true;
  // Gate holds never expire on their own: a bounced/suppressed/NXDOMAIN
  // address stays blocked until the owner fixes it and releases the hold.
  if (isGateHold(input.sendHoldReason)) return true;
  if (input.holdUntil) return new Date(input.holdUntil).getTime() > now.getTime();
  return input.sendHoldReason === "closing_held";
}

/** 48h cooldown between any two sends to the same company/opportunity. */
export function evaluateCooldown(lastSentAt: Date | string | null | undefined, now = new Date(), cooldownHours = COOLDOWN_HOURS): { ok: boolean; holdUntil: Date | null } {
  if (!lastSentAt || cooldownHours <= 0) return { ok: true, holdUntil: null };
  const until = new Date(new Date(lastSentAt).getTime() + cooldownHours * 3600000);
  return { ok: until.getTime() <= now.getTime(), holdUntil: until };
}

// Asia/Riyadh is UTC+3 year-round (no DST).
export function riyadhMinutesOfDay(now = new Date()): number {
  const r = new Date(now.getTime() + 3 * 3600000);
  return r.getUTCHours() * 60 + r.getUTCMinutes();
}
export function riyadhDayStartUtc(now = new Date()): Date {
  const r = new Date(now.getTime() + 3 * 3600000);
  r.setUTCHours(0, 0, 0, 0);
  return new Date(r.getTime() - 3 * 3600000);
}
function parseHHMM(v?: string | null, fallback = 0): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
}
export function isWithinSendWindow(start?: string | null, end?: string | null, now = new Date(), sendDays?: number[]): boolean {
  if (sendDays && sendDays.length && !sendDays.includes(new Date(now.getTime() + 3 * 3600000).getUTCDay())) return false;
  const s = parseHHMM(start, 9 * 60), e = parseHHMM(end, 17 * 60), cur = riyadhMinutesOfDay(now);
  if (s === e) return true;
  return s < e ? cur >= s && cur < e : cur >= s || cur < e;
}
/** Next moment the Riyadh send window opens (for deferring scheduled sends). */
export function nextSendWindowStart(start?: string | null, end?: string | null, now = new Date(), sendDays?: number[]): Date {
  if (isWithinSendWindow(start, end, now, sendDays)) return now;
  const s = parseHHMM(start, 9 * 60);
  for (let i = 0; i < 9; i++) {
    const dayStart = riyadhDayStartUtc(new Date(now.getTime() + i * 86400000));
    const candidate = new Date(dayStart.getTime() + s * 60000);
    if (candidate.getTime() <= now.getTime()) continue;
    if (sendDays && sendDays.length && !sendDays.includes(new Date(candidate.getTime() + 3 * 3600000).getUTCDay())) continue;
    return candidate;
  }
  return new Date(now.getTime() + 86400000);
}

/** Step sequencing: a later (closing/no_reply) step is due only after a prior
 *  journey step was actually SENT and its delay elapsed from that sentAt.
 *  If an earlier step exists unsent (draft/approved/scheduled), not due. */
export function evaluateStepSequencing(input: {
  isClosingStep: boolean;
  hasUnsentPriorStep: boolean;
  priorStepSentAt?: Date | string | null;
  initialSentAt?: Date | string | null;
  afterDays: number;
  now?: Date;
}): { due: boolean; reason: string } {
  const now = input.now ?? new Date();
  if (input.isClosingStep && input.hasUnsentPriorStep) return { due: false, reason: "prior_step_unsent" };
  const base = input.isClosingStep && input.priorStepSentAt ? input.priorStepSentAt : input.initialSentAt;
  if (!base) return { due: false, reason: "nothing_sent" };
  const due = now.getTime() - new Date(base).getTime() >= input.afterDays * 86400000;
  return { due, reason: due ? "due" : "delay_not_elapsed" };
}

export type BulkCandidate = {
  id: string; status: string; contentGenerated: boolean;
  companyId?: string | null; opportunityId?: string | null; toEmail?: string;
  sendHoldReason?: string | null; holdUntil?: Date | string | null;
  isClosing?: boolean;
};
/** Bulk batch: exclude held, never auto-approve held/closing drafts,
 *  max one message per company/opportunity/recipient per batch. */
export function selectBulkBatch(
  candidates: BulkCandidate[],
  cap: number,
  now = new Date(),
  opts: { approvedOnly?: boolean; onePerCompany?: boolean } = {},
) {
  const selected: BulkCandidate[] = [];
  const held: Array<{ id: string; reason: string }> = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    if (!c.contentGenerated) { held.push({ id: c.id, reason: "content_not_generated" }); continue; }
    if (isHeld(c, now)) { held.push({ id: c.id, reason: c.sendHoldReason ?? "held_until" }); continue; }
    if (c.isClosing && c.status !== "Approved") { held.push({ id: c.id, reason: "closing_held" }); continue; }
    if (opts.approvedOnly && c.status !== "Approved") { held.push({ id: c.id, reason: "not_approved" }); continue; }
    const key = c.companyId ?? c.opportunityId ?? c.toEmail ?? c.id;
    if (opts.onePerCompany !== false && seen.has(key)) { held.push({ id: c.id, reason: "one_per_company_per_batch" }); continue; }
    if (selected.length >= cap) { held.push({ id: c.id, reason: "batch_cap" }); continue; }
    seen.add(key); selected.push(c);
  }
  return { selected, held };
}

/** Delivery status rank — never downgrade (Clicked stays Clicked). */
export const DELIVERY_RANK: Record<string, number> = {
  Draft: 0, Approved: 1, Failed: 1, Queued: 2, Sent: 3, Delivered: 4, Opened: 5, Clicked: 6, Bounced: 7, Complained: 7, Received: 7,
};
export function shouldApplyDeliveryStatus(current: string, next: string): boolean {
  return (DELIVERY_RANK[next] ?? 0) >= (DELIVERY_RANK[current] ?? 0);
}

/** Resume rescheduling (owner 2026-12-26): everything resumes from the
 *  resume moment — preserve original order and spacing intervals, distribute
 *  by daily cap inside the send window. No overdue action is diverted to
 *  human review; however long the pause, it is rescheduled from resume. */
export function planResumeReschedule(
  actions: Array<{ id: string; dueAt: Date | string; opportunityId?: string }>,
  resumeAt: Date,
  opts: {
    dailyLimit?: number; sendWindowStart?: string | null; sendWindowEnd?: string | null;
    spacingMinutes?: number; sendDays?: number[]; overdueReviewDays?: number;
  } = {},
) {
  const daily = Math.max(1, opts.dailyLimit ?? 20);
  const spacingMs = Math.max(1, opts.spacingMinutes ?? 1) * 60000;
  const sorted = [...actions].sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  const assignments: Array<{ id: string; newDueAt: Date }> = [];
  const review: Array<{ id: string; reason: string }> = [];
  let slot = nextSendWindowStart(opts.sendWindowStart, opts.sendWindowEnd, resumeAt, opts.sendDays);
  let usedToday = 0;
  for (const a of sorted) {
    if (usedToday >= daily) {
      slot = nextSendWindowStart(opts.sendWindowStart, opts.sendWindowEnd, new Date(riyadhDayStartUtc(slot).getTime() + 86400000 + 60000), opts.sendDays);
      usedToday = 0;
    }
    // Preserve at least the original future due time if it is still ahead.
    const orig = new Date(a.dueAt);
    const when = orig.getTime() > slot.getTime() ? nextSendWindowStart(opts.sendWindowStart, opts.sendWindowEnd, orig, opts.sendDays) : slot;
    assignments.push({ id: a.id, newDueAt: when });
    usedToday++;
    slot = new Date(when.getTime() + spacingMs); // configured spacing, order preserved
    if (!isWithinSendWindow(opts.sendWindowStart, opts.sendWindowEnd, slot, opts.sendDays)) {
      slot = nextSendWindowStart(opts.sendWindowStart, opts.sendWindowEnd, slot, opts.sendDays);
      usedToday = 0;
    }
  }
  return { assignments, review };
}

/** Closing-step signal available on the row itself: contractors/real-estate
 *  journeys name their closing step *-final (mq-final, re-final). Legacy
 *  pre-written closings were stamped with holdUntil but never got
 *  sendHoldReason='closing_held' (26 live mq-final drafts, 2026-12-31), so
 *  every closing check must accept this signal when the flag is missing. */
export function isClosingStepId(journeyStepId?: string | null): boolean {
  return !!journeyStepId && journeyStepId.endsWith("-final");
}
export function isLegacyClosing(m: { sendHoldReason?: string | null; journeyStepId?: string | null; isClosing?: boolean }): boolean {
  return !m.sendHoldReason && (m.isClosing === true || isClosingStepId(m.journeyStepId));
}

/** Closing auto-dispatch gate (owner 2026-12-26, full automation): a due
 *  closing sends itself — no owner approval — only in a RestrictedAutoSend
 *  campaign that is Active and unpaused, with generated content, an active
 *  journey, and no reply / bounce / complaint / suppression. Window, caps,
 *  spacing and cooldown are still enforced at send time by eligibility. */
export function isClosingAutoDispatchEligible(input: {
  status: string; contentGenerated: boolean;
  sendHoldReason?: string | null; holdUntil?: Date | string | null;
  journeyStepId?: string | null; isClosing?: boolean;
  campaignStatus?: string | null; campaignSendingPaused?: boolean; campaignMode?: string | null;
  journeyStatus?: string | null; hasInbound?: boolean; hasBounceOrComplaint?: boolean; suppressed?: boolean;
  masterAutoSend?: boolean; now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  return input.status === "Draft" && input.contentGenerated &&
    (input.sendHoldReason === "closing_held" || isLegacyClosing(input)) &&
    !!input.holdUntil && new Date(input.holdUntil).getTime() <= now.getTime() &&
    input.campaignStatus === "Active" && !input.campaignSendingPaused &&
    input.campaignMode === "RestrictedAutoSend" &&
    (input.journeyStatus == null || input.journeyStatus === "active") &&
    !input.hasInbound && !input.hasBounceOrComplaint && !input.suppressed &&
    input.masterAutoSend !== false;
}

// ── Queue decision lanes (Wave 1 pilot) ─────────────────────────────────────

export type QueueLane = "ready" | "awaiting" | "ungenerated" | "scheduled_later" | "held" | "failed" | "sent";

/**
 * One vocabulary for "sent" (professional redo 2026-12-26 — surfaces used
 * three different status sets under the same Arabic word):
 * - SENT_LANE_STATUSES: the queue «مُرسلة» lane. Queued is included because
 *   the owner already released it; it is in flight, not awaiting a decision.
 * - DISPATCHED_STATUSES: actually handed to the provider (sentAt set).
 *   Bounced/Complained were dispatched too, but live in the failed lane.
 * - ENGAGED_STATUSES: delivered-or-better, for open/click denominators.
 * Counters must name which set they use; never invent a fourth set inline.
 */
export const SENT_LANE_STATUSES = ["Queued", "Sent", "Delivered", "Opened", "Clicked"] as const;
export const DISPATCHED_STATUSES = ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"] as const;
export const ENGAGED_STATUSES = ["Sent", "Delivered", "Opened", "Clicked"] as const;
export const FAILED_LANE_STATUSES = ["Failed", "Bounced", "Complained"] as const;
export const HOLD_REASONS = ["closing_held", "human_review_overdue", ...JOURNEY_STOPPED_HOLD_REASONS, "deferred_by_owner"] as const;

/**
 * THE lane definition — single source of truth. Returns a Prisma-shaped
 * where fragment (plain object, no Prisma import in this pure module) that
 * mirrors classifyQueueLane exactly, hold precedence first. Every surface
 * that counts or lists a lane (messages page, settings live status,
 * followups) must build its query from this, so a count in Settings can
 * never disagree with the lane it links to. Callers add direction/scope.
 */
export function queueLaneWhere(lane: QueueLane, now = new Date()): Record<string, unknown> {
  // Mirrors isHeld() || canReleaseHold() exactly: releasable reasons are
  // held until released whatever holdUntil says; journey_stopped is held
  // only while its hold is future/unstamped (a past stamp = expired hold);
  // any future holdUntil holds regardless of reason.
  const heldOr = [
    { sendHoldReason: { in: [...RELEASABLE_HOLD_REASONS] } },
    { sendHoldReason: { in: [...JOURNEY_STOPPED_HOLD_REASONS] } },
    { holdUntil: { gt: now } },
  ];
  const scheduledLaterOr = [
    { sendHoldReason: "closing_held", OR: [{ holdUntil: null }, { holdUntil: { gt: now } }] },
    { sendHoldReason: "deferred_by_owner", holdUntil: { gt: now } },
    // Legacy closing (2026-12-31): mq-final draft, future holdUntil, flag
    // never stamped — scheduled closing, not an owner decision.
    { sendHoldReason: null, holdUntil: { gt: now }, journeyStepId: { endsWith: "-final" } },
  ];
  // NULL-safe negation (owner 2026-12-27: the 43 contractor drafts vanished
  // from «يحتاج اعتمادك»): SQL three-valued logic makes
  // NOT (sendHoldReason IN (...) OR holdUntil > now) evaluate to NULL — not
  // true — when both columns are NULL, silently excluding every ordinary
  // unheld draft. Negate each column explicitly with its NULL case instead.
  const notHeld = {
    AND: [
      { OR: [{ sendHoldReason: null }, { sendHoldReason: { notIn: [...RELEASABLE_HOLD_REASONS, ...JOURNEY_STOPPED_HOLD_REASONS] } }] },
      { OR: [{ holdUntil: null }, { holdUntil: { lte: now } }] },
    ],
  };
  // Negation of scheduledLaterOr, NULL-safe per column: a legacy closing
  // (reason NULL, *-final step, future holdUntil) IS scheduled, so plain
  // "reason IS NULL" no longer proves not-scheduled.
  const notScheduledLater = {
    AND: [
      { OR: [
        { AND: [{ sendHoldReason: { not: null } }, { sendHoldReason: { not: "closing_held" } }] },
        { sendHoldReason: null },
        { AND: [{ sendHoldReason: "closing_held" }, { holdUntil: { lte: now } }] },
      ] },
      { OR: [
        { AND: [{ sendHoldReason: { not: null } }, { sendHoldReason: { not: "deferred_by_owner" } }] },
        { sendHoldReason: null },
        { AND: [{ sendHoldReason: "deferred_by_owner" }, { OR: [{ holdUntil: null }, { holdUntil: { lte: now } }] }] },
      ] },
      { OR: [
        { sendHoldReason: { not: null } },
        { holdUntil: null },
        { holdUntil: { lte: now } },
        { journeyStepId: null },
        { NOT: { journeyStepId: { endsWith: "-final" } } },
      ] },
    ],
  };
  switch (lane) {
    case "failed": return { status: { in: [...FAILED_LANE_STATUSES] } };
    case "sent": return { status: { in: [...SENT_LANE_STATUSES] } };
    case "scheduled_later": return { status: { in: ["Draft", "Approved"] }, OR: scheduledLaterOr };
    case "held": return { status: { in: ["Draft", "Approved"] }, AND: [{ OR: heldOr }, notScheduledLater] };
    case "ungenerated": return { status: { in: ["Draft", "Approved"] }, contentGenerated: false, ...notHeld };
    case "ready": return { status: "Approved", contentGenerated: true, ...notHeld };
    case "awaiting": return { status: "Draft", contentGenerated: true, ...notHeld };
  }
}

// Seven mutually exclusive lanes — every message is in exactly ONE lane, so
// counts never double-count. Owner flow: awaiting (his approval) -> ready
// (sends automatically in the window) -> sent. Held/ungenerated/failed are
// off-flow states with their own reason on each card.
export const QUEUE_LANES: Array<{ key: QueueLane; label: string; hint: string }> = [
  { key: "awaiting", label: "يحتاج اعتمادك", hint: "مسودات جاهزة: في حملة اعتمادك أنت تنتظرك، وفي حملة «الذكاء الاصطناعي يعتمد ويرسل» تنعتمد آلياً وما تحتاجك" },
  { key: "ready", label: "معتمدة، بتطلع لحالها", hint: "معتمدة وبتطلع لحالها في وقت الإرسال وضمن حد اليوم، وفائض حد اليوم يبقى معتمداً ويطلع بكرة لحاله. ما عليك شيء" },
  { key: "sent", label: "طلعت", hint: "طلعت خلاص. هنا تشوف: وصلت؟ انفتحت؟ جاء رد؟" },
  { key: "scheduled_later", label: "مجدولة لاحقاً", hint: "رسالة أخيرة أو رسالة أجلتها، ولسا ما جاء وقتها. ما عليك شيء؛ الأخيرة بتطلع لحالها في وقتها إذا العميل ما رد وما ارتدت رسالته وما ألغى الاشتراك" },
  { key: "held", label: "واقفة — تحتاج قرارك", hint: "جاء وقتها أو وقفت متابعتها. شوف سببها في بطاقتها، وحررها أو اعتمدها أو ارفضها" },
  { key: "ungenerated", label: "ناقصها محتوى", hint: "ما تنعتمد ولا تطلع لين يكتمل نصها أو صورتها" },
  { key: "failed", label: "ما وصلت", hint: "فشل الإرسال أو ارتدت أو جاءت شكوى. تحتاج معالجة، وما بتطلع لحالها" },
];

/** One lane per message, hold precedence first: a held message is never
 *  «ready» even when approved, and a releasable expired closing stays in the
 *  held decision lane until the owner releases/approves/rejects it. */
export function classifyQueueLane(
  m: { status: string; contentGenerated: boolean; sendHoldReason?: string | null; holdUntil?: Date | string | null; journeyStepId?: string | null; isClosing?: boolean },
  now = new Date(),
): QueueLane {
  if ((FAILED_LANE_STATUSES as readonly string[]).includes(m.status)) return "failed";
  if ((SENT_LANE_STATUSES as readonly string[]).includes(m.status)) return "sent";
  // Scheduled-later (owner 2026-12-26): a closing/deferred draft whose due
  // date is still ahead (or not yet stamped) is NOT a decision item — it
  // sits in «مجدولة لاحقاً» with its due date. At due date the worker
  // auto-sends the closing (RestrictedAutoSend) if no reply/bounce/unsub;
  // until that dispatch lands it may briefly show in the held lane.
  const futureHold = m.holdUntil ? new Date(m.holdUntil).getTime() > now.getTime() : null;
  if ((m.sendHoldReason === "closing_held" && futureHold !== false) ||
      (m.sendHoldReason === "deferred_by_owner" && futureHold === true) ||
      (isLegacyClosing(m) && futureHold === true)) return "scheduled_later";
  if (isHeld(m, now) || canReleaseHold(m)) return "held";
  if (!m.contentGenerated) return "ungenerated";
  return m.status === "Approved" ? "ready" : "awaiting";
}

/**
 * Approved daily-cap overflow (owner 2026-12-30/31): an approved, generated,
 * unheld message that cannot leave today only because the daily cap is
 * full — or because the ready queue ahead of it already fills today's
 * remaining capacity — is NOT a decision item and must never be reverted
 * to Draft (that dumped 36 AI-approved messages into «يحتاج اعتمادك»).
 * It stays Approved in the ready lane; the dispatcher's daily-cap guard
 * (emails.ts) holds it today and sends it next window/day on its own.
 * No manual hold, no owner release.
 */
export const DAILY_CAP_OVERFLOW_LABEL = "فائض حد اليوم، بتطلع بكرة";
export const CARRIED_OVER_LABEL = "فائض أمس، مجدولة اليوم";

export type DailyCapState = {
  sentTodayGlobal: number;
  globalDailyLimit: number;
  sentTodayCampaign?: number;
  campaignDailyLimit?: number;
  /** 0-based position in today's ready queue (oldest approved first). */
  queuePosition?: number;
  windowStart?: string;
  windowEnd?: string;
};

export type ApprovedOverflowState = {
  key: "daily_cap_overflow" | "carried_over";
  label: string;
  due: "today" | "tomorrow";
  /** e.g. «مجدولة اليوم 07:00–15:00» / «مجدولة بكرة 07:00–15:00». */
  scheduledLabel: string;
};

/**
 * Tag by due state (owner design 2026-12-31): carried over from a previous
 * Riyadh day and inside today's remaining capacity → «فائض أمس، مجدولة
 * اليوم»; today's cap full or queue ahead fills remaining capacity →
 * «فائض حد اليوم، بتطلع بكرة». Rescheduling is automatic: the message
 * stays Approved with its original approvedAt, the dispatcher sends
 * oldest approved first (journey.ts dispatchApprovedQueue), and the
 * daily-cap guard resets with the Riyadh day — no owner action, no
 * re-approval.
 */
export function approvedOverflowState(
  m: { status: string; contentGenerated: boolean; sendHoldReason?: string | null; holdUntil?: Date | string | null; approvedAt?: Date | string | null },
  cap: DailyCapState,
  now = new Date(),
): ApprovedOverflowState | null {
  if (classifyQueueLane(m, now) !== "ready") return null;
  const globalRemaining = cap.globalDailyLimit - cap.sentTodayGlobal;
  const campaignRemaining =
    cap.campaignDailyLimit !== undefined && cap.sentTodayCampaign !== undefined
      ? cap.campaignDailyLimit - cap.sentTodayCampaign
      : Number.POSITIVE_INFINITY;
  const remaining = Math.min(globalRemaining, campaignRemaining);
  const window = cap.windowStart && cap.windowEnd ? ` ${cap.windowStart}–${cap.windowEnd}` : "";
  const overflowTomorrow = remaining <= 0 || (cap.queuePosition !== undefined && cap.queuePosition >= remaining);
  if (overflowTomorrow) {
    return { key: "daily_cap_overflow", label: DAILY_CAP_OVERFLOW_LABEL, due: "tomorrow", scheduledLabel: `مجدولة بكرة${window}` };
  }
  const carriedOver = !!m.approvedAt && new Date(m.approvedAt).getTime() < riyadhDayStartUtc(now).getTime();
  if (carriedOver) {
    return { key: "carried_over", label: CARRIED_OVER_LABEL, due: "today", scheduledLabel: `مجدولة اليوم${window}` };
  }
  return null;
}

export function approvedOverflowReason(
  m: Parameters<typeof approvedOverflowState>[0],
  cap: DailyCapState,
  now = new Date(),
): { key: string; label: string } | null {
  const s = approvedOverflowState(m, cap, now);
  return s ? { key: s.key, label: s.label } : null;
}

/**
 * Honest awaiting-lane naming by campaign mode (owner 2026-12-31): in an
 * AI approve+send campaign (RestrictedAutoSend) a generated draft does not
 * need the owner's approval, so the tab must not claim it does. Counts and
 * lane membership are unchanged — only the label/hint tell the truth.
 */
export function queueLaneLabel(
  lane: QueueLane,
  campaignMode?: string | null,
): { label: string; hint: string } {
  const base = QUEUE_LANES.find((l) => l.key === lane)!;
  if (lane !== "awaiting") return { label: base.label, hint: base.hint };
  if (campaignMode === "RestrictedAutoSend") {
    return {
      label: "جاهزة للاعتماد الآلي",
      hint: "مسودات جاهزة في حملة «الذكاء الاصطناعي يعتمد ويرسل» — ما تحتاج اعتمادك، تنعتمد وتطلع لحالها ضمن حد اليوم",
    };
  }
  return { label: base.label, hint: base.hint };
}

/** Does a generated draft genuinely need the owner's approval decision? */
export function draftNeedsOwnerApproval(campaignMode?: string | null): boolean {
  return campaignMode !== "RestrictedAutoSend";
}

// ── Four message tabs (owner 2026-12-31) ────────────────────────────────────
// Seven lanes confused the owner: he could not tell «واقفة تحتاج قرارك»
// from «جاهزة للاعتماد», nor what «ناقصها محتوى» / «ما وصلت» were. The
// page now shows FOUR tabs; backend lanes stay the single definition and
// map into tabs mutually exclusively, so totals are preserved:
//   outgoing  «بتطلع لحالها»   ready + scheduled-later + AI-mode drafts
//   decision  «تحتاج قرارك»    held + owner-approval-mode drafts ONLY
//   unwritten «ما انكتبت للحين» ungenerated templates (system work)
//   sent      «طلعت»          sent + failed, ما وصلت is a filter chip
export type MessageTab = "outgoing" | "decision" | "unwritten" | "sent";
export type SentFilter = "all" | "delivered" | "opened" | "clicked" | "not_delivered";

export const MESSAGE_TABS: Array<{ key: MessageTab; label: string; hint: string }> = [
  { key: "outgoing", label: "بتطلع لحالها", hint: "معتمدة أو مجدولة أو جاهزة للاعتماد الآلي، وبتطلع لحالها في وقتها. ما عليك شيء" },
  { key: "decision", label: "تحتاج قرارك", hint: "بس اللي يحتاج قرارك فعلاً: واقفة تنتظر فك أو اعتماد أو رفض. غيرها ما يظهر هنا" },
  { key: "unwritten", label: "ما انكتبت للحين", hint: "قوالب متابعة، النظام يعيد كتابتها لكل عميل محتمل قبل موعدها. ما عليك شيء" },
  { key: "sent", label: "طلعت", hint: "طلعت خلاص. صفّها: وصلت، انفتحت، انضغطت، أو ما وصلت" },
];

export const SENT_FILTERS: Array<{ key: SentFilter; label: string; statuses: string[] }> = [
  { key: "all", label: "الكل", statuses: [...SENT_LANE_STATUSES, ...FAILED_LANE_STATUSES] },
  { key: "delivered", label: "وصلت", statuses: ["Delivered", "Opened", "Clicked"] },
  { key: "opened", label: "انفتحت", statuses: ["Opened", "Clicked"] },
  { key: "clicked", label: "انضغطت", statuses: ["Clicked"] },
  { key: "not_delivered", label: "ما وصلت", statuses: [...FAILED_LANE_STATUSES] },
];

export function sentFilterWhere(filter: SentFilter): Record<string, unknown> {
  const f = SENT_FILTERS.find((x) => x.key === filter) ?? SENT_FILTERS[0];
  return { status: { in: f.statuses } };
}

/** Which of the four tabs a message lives in. AI-mode generated drafts are
 *  system work («بتطلع لحالها»), never an owner decision. */
export function classifyMessageTab(
  m: { status: string; contentGenerated: boolean; sendHoldReason?: string | null; holdUntil?: Date | string | null; journeyStepId?: string | null; isClosing?: boolean },
  campaignMode?: string | null,
  now = new Date(),
): MessageTab {
  const lane = classifyQueueLane(m, now);
  switch (lane) {
    case "ready":
    case "scheduled_later":
      return "outgoing";
    case "awaiting":
      return draftNeedsOwnerApproval(campaignMode) ? "decision" : "outgoing";
    case "held":
      return "decision";
    case "ungenerated":
      return "unwritten";
    case "sent":
    case "failed":
      return "sent";
  }
}

/** Prisma-shaped where for a tab — built only from queueLaneWhere so tab
 *  counts, lane counts and rows can never disagree. */
export function messageTabWhere(tab: MessageTab, now = new Date(), sentFilter: SentFilter = "all"): Record<string, unknown> {
  const aiDrafts = { AND: [queueLaneWhere("awaiting", now), { campaign: { is: { mode: "RestrictedAutoSend" } } }] };
  const ownerDrafts = { AND: [queueLaneWhere("awaiting", now), { OR: [{ campaignId: null }, { campaign: { is: { mode: { not: "RestrictedAutoSend" } } } }] }] };
  switch (tab) {
    case "outgoing":
      return { OR: [queueLaneWhere("ready", now), queueLaneWhere("scheduled_later", now), aiDrafts] };
    case "decision":
      return { OR: [queueLaneWhere("held", now), ownerDrafts] };
    case "unwritten":
      return queueLaneWhere("ungenerated", now);
    case "sent":
      return sentFilterWhere(sentFilter);
  }
}

/** Old ?lane= / ?status= links land on the new tab (+ sent filter). */
export function resolveMessageTabParam(params: {
  tab?: string | null;
  lane?: string | null;
  status?: string | null;
  filter?: string | null;
}): { tab: MessageTab; filter: SentFilter } {
  const filter: SentFilter = SENT_FILTERS.some((f) => f.key === params.filter)
    ? (params.filter as SentFilter)
    : "all";
  if (MESSAGE_TABS.some((t) => t.key === params.tab)) {
    return { tab: params.tab as MessageTab, filter };
  }
  switch (params.lane) {
    case "ready":
    case "scheduled_later":
      return { tab: "outgoing", filter };
    case "awaiting":
    case "held":
    case "decision":
      return { tab: "decision", filter };
    case "ungenerated":
      return { tab: "unwritten", filter };
    case "failed":
      return { tab: "sent", filter: "not_delivered" };
    case "sent":
      return { tab: "sent", filter };
  }
  if (params.status === "sent") return { tab: "sent", filter };
  if (params.status === "pending") return { tab: "decision", filter };
  return { tab: "outgoing", filter };
}

export type BulkApproveCandidate = BulkCandidate & {
  campaignStatus?: string | null;
  campaignMode?: string | null;
  campaignSendingPaused?: boolean | null;
};

/** Bulk APPROVE (no send): only generated, non-held drafts. Held includes
 *  every hold reason the queue lane treats as held (closing / deferred /
 *  journey-stopped / overdue-review / future holdUntil) plus legacy closing
 *  drafts whose hold flag is missing. Stopped and research-only campaigns
 *  approve nothing here — a stopped campaign (e.g. insurance) is untouched
 *  even when the owner explicitly filters to «كل الحملات». Approval itself
 *  still runs approveEmail per message (suppression/address gates). */
export function selectBulkApprovable(
  candidates: BulkApproveCandidate[],
  now = new Date(),
) {
  const selected: BulkApproveCandidate[] = [];
  const excluded: Array<{ id: string; reason: string }> = [];
  for (const c of candidates) {
    if (c.status !== "Draft") { excluded.push({ id: c.id, reason: "not_approved" }); continue; }
    if (!c.contentGenerated) { excluded.push({ id: c.id, reason: "content_not_generated" }); continue; }
    if (isCampaignStopped(c.campaignStatus) || c.campaignSendingPaused) { excluded.push({ id: c.id, reason: "campaign_paused" }); continue; }
    if (c.campaignMode === "ResearchOnly") { excluded.push({ id: c.id, reason: "campaign_research_only" }); continue; }
    const heldReason =
      c.sendHoldReason && ["closing_held", "human_review_overdue", "deferred_by_owner", ...JOURNEY_STOPPED_HOLD_REASONS].includes(c.sendHoldReason)
        ? c.sendHoldReason
        : c.holdUntil && new Date(c.holdUntil).getTime() > now.getTime()
          ? "held_until"
          : c.isClosing
            ? "closing_held"
            : null;
    if (heldReason) { excluded.push({ id: c.id, reason: heldReason }); continue; }
    selected.push(c);
  }
  return { selected, excluded };
}

/** Bulk preview summary: who is in, who is out and why (Arabic), before any
 *  approve/send happens. Pure — reuses selectBulkBatch. */
export function summarizeBulkPreview(
  candidates: BulkCandidate[],
  cap: number,
  now = new Date(),
  opts: { approvedOnly?: boolean; onePerCompany?: boolean } = {},
) {
  const { selected, held } = selectBulkBatch(candidates, cap, now, opts);
  const excludedByReason: Record<string, number> = {};
  for (const h of held) excludedByReason[h.reason] = (excludedByReason[h.reason] ?? 0) + 1;
  return {
    includedIds: selected.map((s) => s.id),
    included: selected.length,
    excluded: held.length,
    excludedByReason,
    excludedLabels: Object.entries(excludedByReason).map(([reason, count]) => ({ reason, label: holdReasonAr(reason), count })),
  };
}
