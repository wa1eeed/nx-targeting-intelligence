/**
 * One definition of "the customer replied, so automated follow-up stopped"
 * (owner 2027-01-01). Every surface — opportunity card/detail, company
 * profile, message cards, reply inbox — derives the sticker from this
 * helper so the state can never read differently in two places.
 */
export const REPLY_STOPPED_TEXT = "وقفت المتابعة آلياً — رد العميل";
export const CANCELLED_STEP_TEXT = "لن تُرسل — رد العميل";

export type ReplyStoppedInput = {
  /** Opportunity status, e.g. "Replied". */
  status?: string | null;
  /** Opportunity journeyStatus: active | stopped | done. */
  journeyStatus?: string | null;
  /** A human inbound reply exists for this opportunity/company. */
  hasInboundReply?: boolean;
};

/** True only when follow-up stopped BECAUSE the customer replied —
 *  not for manual stops, bounces, or a completed journey. */
export function isReplyStopped(input: ReplyStoppedInput): boolean {
  if (input.status === "Replied") return true;
  return input.journeyStatus === "stopped" && !!input.hasInboundReply;
}

/** Legacy nextAction written before 2027-01-01 («رد المؤسس») reads as the
 *  clear action it always meant. New writes use «يحتاج ردك» directly. */
export function displayNextAction(nextAction?: string | null): string | null {
  if (!nextAction) return null;
  return nextAction.trim() === "رد المؤسس" ? "يحتاج ردك" : nextAction;
}
