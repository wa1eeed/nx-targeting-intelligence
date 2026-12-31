/**
 * Where a message sits in its opportunity's email journey (owner 2026-12-26):
 * first / follow-up / closing, its number of the planned total for THIS
 * opportunity in THIS campaign, how many already went out, and which steps
 * remain after it. Totals vary per opportunity/campaign because journey
 * branches (clicked / opened / no-open are alternatives for one follow-up
 * slot) only fire when their event happens.
 */
export type JourneyStepLike = {
  id: string;
  name?: string;
  trigger: { on: string; afterDays?: number };
};
export type SiblingEmail = {
  id: string;
  status: string;
  subject?: string | null;
  journeyStepId?: string | null;
  sendHoldReason?: string | null;
  sentAt?: Date | string | null;
  createdAt: Date | string;
};
export type PendingAction = { opportunityId: string; stepId: string };

export type MessageJourneyPosition = {
  kind: "first" | "followup" | "closing" | "standalone";
  kindLabel: string;
  stepLabel: string | null;
  /** 1-based position among this opportunity's messages. */
  position: number;
  /** Planned total for this opportunity (existing + pending + possible slots). */
  total: number;
  sentCount: number;
  remaining: string[];
  /** Planned steps that will never send because the journey stopped
   *  (owner 2027-01-01): shown struck-through as «لن تُرسل — رد العميل»,
   *  never as pending/scheduled. */
  cancelledRemaining: string[];
  journeyStopped: boolean;
  stoppedByReply: boolean;
};

/** Planned messages for one customer: the first message + ONE follow-up
 *  slot (clicked/opened/no-open are alternatives) + closing/other steps.
 *  The single denominator every surface uses (2027-01-01). */
export function plannedJourneyTotal(steps: JourneyStepLike[]): number {
  if (!steps.length) return 1;
  const branch = steps.some((s) => ["clicked", "opened", "no_open"].includes(s.trigger.on)) ? 1 : 0;
  const rest = steps.filter((s) => !["clicked", "opened", "no_open"].includes(s.trigger.on)).length;
  return 1 + branch + rest;
}

const SENT = ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"];
const TRIGGER_AR: Record<string, string> = {
  clicked: "متابعة النقر",
  opened: "متابعة الفتح دون رد",
  no_open: "متابعة عدم الفتح",
  no_reply: "رسالة أخيرة عند عدم الرد",
};

function time(v: Date | string | null | undefined): number {
  const t = v ? new Date(v).getTime() : NaN;
  return Number.isNaN(t) ? 0 : t;
}

export function isClosingEmail(e: SiblingEmail, steps: JourneyStepLike[]): boolean {
  const step = steps.find((s) => s.id === e.journeyStepId);
  return (
    step?.trigger.on === "no_reply" ||
    e.sendHoldReason === "closing_held" ||
    (e.subject ?? "").includes("آخر متابعة")
  );
}

function kindOf(e: SiblingEmail, steps: JourneyStepLike[], position: number): MessageJourneyPosition["kind"] {
  if (isClosingEmail(e, steps)) return "closing";
  if (position <= 1 && !e.journeyStepId) return "first";
  return "followup";
}

const KIND_AR = { first: "الرسالة الأولى", followup: "متابعة", closing: "رسالة أخيرة", standalone: "رسالة مستقلة" } as const;

export function journeyPositionFor(args: {
  email: SiblingEmail & { opportunityId?: string | null };
  siblings: SiblingEmail[];
  pendingActions?: PendingAction[];
  steps?: JourneyStepLike[];
  journeyEnabled?: boolean;
  journeyStopped?: boolean;
  stoppedByReply?: boolean;
}): MessageJourneyPosition {
  const steps = args.steps ?? [];
  const email = args.email;
  if (!email.opportunityId) {
    const kind = isClosingEmail(email, steps) ? "closing" : "standalone";
    return {
      kind, kindLabel: KIND_AR[kind], stepLabel: null, position: 1, total: 1,
      sentCount: SENT.includes(email.status) ? 1 : 0, remaining: [], cancelledRemaining: [], journeyStopped: false, stoppedByReply: false,
    };
  }
  // Chronological by creation; pre-written follow-up + closing share a
  // creation moment, so the closing always sorts last among equals.
  const siblings = [...args.siblings].sort(
    (a, b) =>
      time(a.createdAt) - time(b.createdAt) ||
      Number(isClosingEmail(a, steps)) - Number(isClosingEmail(b, steps)) ||
      time(a.sentAt) - time(b.sentAt),
  );
  const idx = siblings.findIndex((s) => s.id === email.id);
  const position = idx >= 0 ? idx + 1 : siblings.length + 1;
  const kind = kindOf(email, steps, position);
  const step = steps.find((s) => s.id === email.journeyStepId);
  const stepLabel = step ? step.name?.trim() || TRIGGER_AR[step.trigger.on] || null : null;
  const sentCount = siblings.filter((s) => SENT.includes(s.status)).length;
  const stopped = !!args.journeyStopped;

  const wouldRemain: string[] = [];
  {
    const remaining = wouldRemain;
    // Unsent messages already written after this one.
    for (const s of siblings.slice(idx + 1)) {
      if (!SENT.includes(s.status)) remaining.push(KIND_AR[kindOf(s, steps, siblings.indexOf(s) + 1)]);
    }
    // Pending journey actions that have not produced a message yet.
    const pending = (args.pendingActions ?? []).filter((a) => a.opportunityId === email.opportunityId);
    for (const a of pending) {
      if (siblings.some((s) => s.journeyStepId === a.stepId)) continue;
      const st = steps.find((s) => s.id === a.stepId);
      remaining.push(st ? st.name?.trim() || TRIGGER_AR[st.trigger.on] || "خطوة مسار" : "خطوة مسار");
    }
    // Possible future slots from the campaign journey not yet fired/pending.
    // clicked/opened/no_open are alternative branches of ONE follow-up slot.
    if (args.journeyEnabled && steps.length) {
      const fired = new Set(siblings.map((s) => s.journeyStepId).filter(Boolean));
      const pendingIds = new Set(pending.map((a) => a.stepId));
      const branchSteps = steps.filter((s) => ["clicked", "opened", "no_open"].includes(s.trigger.on));
      const branchTaken =
        branchSteps.some((s) => fired.has(s.id) || pendingIds.has(s.id)) ||
        siblings.some((s, i) => kindOf(s, steps, i + 1) === "followup");
      if (branchSteps.length && !branchTaken && kind !== "closing") remaining.push("متابعة حسب الفتح/النقر");
      for (const s of steps.filter((x) => x.trigger.on === "no_reply")) {
        const closingExists = siblings.some((x) => isClosingEmail(x, steps));
        if (!fired.has(s.id) && !pendingIds.has(s.id) && !closingExists && kind !== "closing") {
          remaining.push("رسالة أخيرة");
        }
      }
    }
  }

  const currentUnsent = SENT.includes(email.status) ? 0 : 1;
  const planned = plannedJourneyTotal(steps);
  const total = Math.max(position, planned, sentCount + currentUnsent + wouldRemain.length, siblings.length);
  return {
    kind, kindLabel: KIND_AR[kind], stepLabel, position, total, sentCount,
    remaining: stopped ? [] : wouldRemain,
    cancelledRemaining: stopped ? wouldRemain : [],
    journeyStopped: stopped,
    stoppedByReply: !!args.stoppedByReply,
  };
}
