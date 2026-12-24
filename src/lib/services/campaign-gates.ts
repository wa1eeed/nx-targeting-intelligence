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
