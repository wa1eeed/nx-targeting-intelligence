/**
 * Lead (company) page definitions (owner 2026-12-31 06:20): tab counts and
 * the per-message status strip, one definition each so the numbers on the
 * tabs always reconcile with what is inside them.
 */

export type LeadTabCounts = {
  opportunities: number;
  messages: number;
  scheduled: number;
};

/** Counts shown beside each lead-page tab title. Messages uses the total
 *  email count (not the page-capped list) so it never understates. */
export function leadTabCounts(input: {
  opportunities: number;
  messagesTotal: number;
  scheduled: number;
}): LeadTabCounts {
  return {
    opportunities: Math.max(0, input.opportunities),
    messages: Math.max(0, input.messagesTotal),
    scheduled: Math.max(0, input.scheduled),
  };
}

export type MessageStripStepKey = "sent" | "delivered" | "opened" | "clicked" | "replied";
export type MessageStripStep = {
  key: MessageStripStepKey;
  label: string;
  reached: boolean;
  at: Date | null;
  /** Will never happen because the customer replied and follow-up
   *  auto-stopped (owner 2027-01-01): render struck-through. */
  cancelledByReply?: boolean;
};
export type MessageStrip = {
  steps: MessageStripStep[];
  /** Terminal outcome that ends the strip, if any. */
  terminal: { label: string; at: Date | null } | null;
  /** Message never left (draft/approved/queued/failed/cancelled). */
  notSentLabel: string | null;
};

export type MessageStripInput = {
  status: string;
  direction?: string;
  sentAt?: Date | string | null;
  openedAt?: Date | string | null;
  clickedAt?: Date | string | null;
  bouncedAt?: Date | string | null;
  failureAt?: Date | string | null;
  deliveryEvents?: unknown;
  /** Earliest inbound reply threaded to / received after this message. */
  repliedAt?: Date | string | null;
};

function validDate(v: Date | string | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function eventAt(events: unknown, type: string): Date | null {
  if (!Array.isArray(events)) return null;
  for (const ev of events as any[]) {
    if (ev?.type === type && ev?.at) {
      const d = validDate(ev.at);
      if (d) return d;
    }
  }
  return null;
}

const STEP_LABELS: Record<MessageStripStepKey, string> = {
  sent: "أُرسلت",
  delivered: "وصلت",
  opened: "فُتحت",
  clicked: "نُقر الرابط",
  replied: "ردّ",
};

const NOT_SENT: Record<string, string> = {
  Draft: "مسودة — ما طلعت للحين",
  Approved: "معتمدة — بتطلع لحالها",
  Queued: "في الطابور — ما طلعت للحين",
  Cancelled: "ملغاة — ما طلعت",
  Failed: "فشل الإرسال — ما وصلت",
};

/**
 * أُرسلت ← وصلت ← فُتحت ← نُقر الرابط ← ردّ, each step reached only on
 * recorded evidence (timestamps / delivery events / status), never inferred
 * beyond the furthest recorded stage. Bounced/complained/unsubscribed end
 * the strip as a marked terminal outcome.
 */
export function messageStatusStrip(e: MessageStripInput): MessageStrip {
  const sent = validDate(e.sentAt) ?? eventAt(e.deliveryEvents, "email.sent");
  const delivered = eventAt(e.deliveryEvents, "email.delivered");
  const opened = validDate(e.openedAt) ?? eventAt(e.deliveryEvents, "email.opened");
  const clicked = validDate(e.clickedAt) ?? eventAt(e.deliveryEvents, "email.clicked");
  const bounced = validDate(e.bouncedAt) ?? eventAt(e.deliveryEvents, "email.bounced");
  const complained = eventAt(e.deliveryEvents, "email.complained");
  const unsubscribed = eventAt(e.deliveryEvents, "email.unsubscribed");
  const replied = validDate(e.repliedAt);

  // Furthest recorded stage by status, so a status-only row (no event
  // timestamps) still lights the steps it provably passed.
  const statusStage: Record<string, number> = {
    Sent: 0, Delivered: 1, Opened: 2, Clicked: 3,
    Bounced: 0, Complained: 1,
  };
  const stage = statusStage[e.status] ?? -1;
  const ats: (Date | null)[] = [sent, delivered, opened, clicked, replied];
  const keys: MessageStripStepKey[] = ["sent", "delivered", "opened", "clicked", "replied"];
  const steps: MessageStripStep[] = keys.map((key, i) => ({
    key,
    label: STEP_LABELS[key],
    reached: ats[i] !== null || i <= stage || (key === "replied" && replied !== null),
    at: ats[i],
  }));
  // A reply proves delivery at minimum; a click proves open+delivery.
  if (steps[4].reached) {
    steps[0].reached = true; steps[1].reached = true;
    // Unreached tracking stages after a reply are cancelled, not pending:
    // follow-up already auto-stopped because the customer replied.
    for (const s of steps) if (!s.reached) s.cancelledByReply = true;
  }
  if (steps[3].reached) { steps[0].reached = true; steps[1].reached = true; steps[2].reached = true; }
  if (steps[2].reached) { steps[0].reached = true; steps[1].reached = true; }

  let terminal: MessageStrip["terminal"] = null;
  if (e.status === "Bounced" || bounced) terminal = { label: "ارتدت — ما وصلت", at: bounced };
  else if (e.status === "Complained" || complained) terminal = { label: "اشتكى المستلم", at: complained };
  else if (unsubscribed) terminal = { label: "ألغى الاشتراك", at: unsubscribed };

  const notSentLabel = !steps[0].reached && !terminal ? (NOT_SENT[e.status] ?? null) : null;
  return { steps, terminal, notSentLabel };
}
