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
  cooldown_48h: "فترة تهدئة ٤٨ ساعة بين رسالتين لنفس الشركة",
  outside_send_window: "خارج نافذة الإرسال (توقيت الرياض)",
  closing_held: "رسالة ختامية محجوبة حتى يحين موعدها بعد المتابعة",
  held_until: "محجوبة حتى موعد الاستحقاق",
  campaign_paused: "الحملة موقفة",
  suppressed: "العنوان في قائمة المنع",
  content_not_generated: "المحتوى غير مولّد",
  not_approved: "غير معتمدة",
  journey_stopped: "توقف المسار (رد/ارتداد/شكوى/إلغاء اشتراك)",
  human_review_overdue: "تأخرت أكثر من ٧ أيام — تحتاج مراجعة بشرية",
};

/** A draft is held when it has a hold reason whose due date is still future,
 *  or a permanent-until-cleared reason (closing/journey stopped/review). */
export function isHeld(input: { sendHoldReason?: string | null; holdUntil?: Date | string | null }, now = new Date()): boolean {
  if (input.holdUntil && new Date(input.holdUntil).getTime() > now.getTime()) return true;
  return ["closing_held", "journey_stopped", "human_review_overdue"].includes(input.sendHoldReason ?? "");
}

/** 48h cooldown between any two sends to the same company/opportunity. */
export function evaluateCooldown(lastSentAt: Date | string | null | undefined, now = new Date()): { ok: boolean; holdUntil: Date | null } {
  if (!lastSentAt) return { ok: true, holdUntil: null };
  const until = new Date(new Date(lastSentAt).getTime() + COOLDOWN_HOURS * 3600000);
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
export function isWithinSendWindow(start?: string | null, end?: string | null, now = new Date()): boolean {
  const s = parseHHMM(start, 9 * 60), e = parseHHMM(end, 17 * 60), cur = riyadhMinutesOfDay(now);
  if (s === e) return true;
  return s < e ? cur >= s && cur < e : cur >= s || cur < e;
}
/** Next moment the Riyadh send window opens (for deferring scheduled sends). */
export function nextSendWindowStart(start?: string | null, end?: string | null, now = new Date()): Date {
  if (isWithinSendWindow(start, end, now)) return now;
  const s = parseHHMM(start, 9 * 60);
  const dayStart = riyadhDayStartUtc(now);
  let candidate = new Date(dayStart.getTime() + s * 60000);
  if (candidate.getTime() <= now.getTime()) candidate = new Date(candidate.getTime() + 86400000);
  return candidate;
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
export function selectBulkBatch(candidates: BulkCandidate[], cap: number, now = new Date()) {
  const selected: BulkCandidate[] = [];
  const held: Array<{ id: string; reason: string }> = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    if (!c.contentGenerated) { held.push({ id: c.id, reason: "content_not_generated" }); continue; }
    if (isHeld(c, now)) { held.push({ id: c.id, reason: c.sendHoldReason ?? "held_until" }); continue; }
    if (c.isClosing && c.status !== "Approved") { held.push({ id: c.id, reason: "closing_held" }); continue; }
    const key = c.companyId ?? c.opportunityId ?? c.toEmail ?? c.id;
    if (seen.has(key)) { held.push({ id: c.id, reason: "one_per_company_per_batch" }); continue; }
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

/** Resume rescheduling: from resume moment, preserve order, distribute by
 *  daily cap inside send window; >7d overdue -> human review (held). */
export function planResumeReschedule(
  actions: Array<{ id: string; dueAt: Date | string; opportunityId?: string }>,
  resumeAt: Date,
  opts: { dailyLimit?: number; sendWindowStart?: string | null; sendWindowEnd?: string | null } = {},
) {
  const daily = Math.max(1, opts.dailyLimit ?? 20);
  const sorted = [...actions].sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  const assignments: Array<{ id: string; newDueAt: Date }> = [];
  const review: Array<{ id: string; reason: string }> = [];
  let slot = nextSendWindowStart(opts.sendWindowStart, opts.sendWindowEnd, resumeAt);
  let usedToday = 0;
  for (const a of sorted) {
    if (resumeAt.getTime() - new Date(a.dueAt).getTime() > 7 * 86400000) {
      review.push({ id: a.id, reason: "human_review_overdue" }); continue;
    }
    if (usedToday >= daily) {
      slot = nextSendWindowStart(opts.sendWindowStart, opts.sendWindowEnd, new Date(riyadhDayStartUtc(slot).getTime() + 86400000 + 60000));
      usedToday = 0;
    }
    // Preserve at least the original future due time if it is still ahead.
    const orig = new Date(a.dueAt);
    const when = orig.getTime() > slot.getTime() ? nextSendWindowStart(opts.sendWindowStart, opts.sendWindowEnd, orig) : slot;
    assignments.push({ id: a.id, newDueAt: when });
    usedToday++;
    slot = new Date(when.getTime() + 60000); // 1-minute spacing, order preserved
    if (!isWithinSendWindow(opts.sendWindowStart, opts.sendWindowEnd, slot)) {
      slot = nextSendWindowStart(opts.sendWindowStart, opts.sendWindowEnd, slot);
      usedToday = 0;
    }
  }
  return { assignments, review };
}
