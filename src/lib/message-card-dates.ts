/**
 * Labeled lifecycle dates for a message card (owner 2026-12-26).
 *
 * A bare relative date next to the recipient («8 days ago») read as the send
 * date when it was actually the draft-creation date. Every date on a card
 * therefore carries its meaning, the date that matters for the message's
 * current state leads, and the rest follow in lifecycle order.
 */
export type MessageDateKey =
  | "sent"
  | "due"
  | "created"
  | "approved"
  | "delivered"
  | "opened"
  | "clicked"
  | "bounced"
  | "updated";

export type MessageDateRow = {
  key: MessageDateKey;
  label: string;
  at: Date;
  /** The one date that answers «where is this message now?» — rendered first. */
  primary: boolean;
  /** Arabic relative label, e.g. «قبل ٨ أيام» / «بعد ٦ أيام». */
  relative: string;
};

export type MessageDatesInput = {
  status: string;
  createdAt: Date | string;
  updatedAt?: Date | string | null;
  approvedAt?: Date | string | null;
  sentAt?: Date | string | null;
  openedAt?: Date | string | null;
  clickedAt?: Date | string | null;
  bouncedAt?: Date | string | null;
  holdUntil?: Date | string | null;
  sendHoldReason?: string | null;
  deliveryEvents?: unknown;
};

function validDate(v: Date | string | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function eventAt(events: unknown, type: string): Date | null {
  if (!Array.isArray(events)) return null;
  // First occurrence: the moment the stage was reached, not the latest repeat.
  for (const ev of events as any[]) {
    if (ev?.type === type && ev?.at) {
      const d = validDate(ev.at);
      if (d) return d;
    }
  }
  return null;
}

export function relativeAr(at: Date, now: Date = new Date()): string {
  const sec = Math.round((at.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(sec);
  const rtf = new Intl.RelativeTimeFormat("ar-SA-u-nu-latn", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  if (abs < 45) return "الآن";
  for (const [unit, secs] of units) {
    if (abs >= secs) return rtf.format(Math.round(sec / secs), unit);
  }
  return rtf.format(Math.round(sec), "second");
}

export function messageDateRows(e: MessageDatesInput, now: Date = new Date()): MessageDateRow[] {
  const created = validDate(e.createdAt);
  const approved = validDate(e.approvedAt);
  const sent = validDate(e.sentAt);
  const due = validDate(e.holdUntil);
  const delivered = eventAt(e.deliveryEvents, "email.delivered");
  const opened = validDate(e.openedAt) ?? eventAt(e.deliveryEvents, "email.opened");
  const clicked = validDate(e.clickedAt) ?? eventAt(e.deliveryEvents, "email.clicked");
  const bounced = validDate(e.bouncedAt) ?? eventAt(e.deliveryEvents, "email.bounced");
  const updated = validDate(e.updatedAt);

  const rows: { key: MessageDateKey; label: string; at: Date }[] = [];
  if (created) rows.push({ key: "created", label: "أُنشئت المسودة", at: created });
  // «آخر تعديل» only when it says something creation does not, and never for
  // sent mail where delivery events would masquerade as edits.
  if (updated && created && !sent && updated.getTime() - created.getTime() > 60_000) {
    rows.push({ key: "updated", label: "آخر تعديل", at: updated });
  }
  if (approved) rows.push({ key: "approved", label: "اعتُمدت", at: approved });
  if (due && !sent) {
    rows.push({
      key: "due",
      label: e.sendHoldReason === "closing_held" ? "تستحق الإرسال" : "محجوبة حتى",
      at: due,
    });
  }
  if (sent) rows.push({ key: "sent", label: "أُرسلت", at: sent });
  if (delivered) rows.push({ key: "delivered", label: "وصلت", at: delivered });
  if (opened) rows.push({ key: "opened", label: "فُتحت أول مرة", at: opened });
  if (clicked) rows.push({ key: "clicked", label: "نُقرت أول مرة", at: clicked });
  if (bounced) rows.push({ key: "bounced", label: "ارتدّت", at: bounced });

  // Primary = the date answering the owner's question for this state:
  // sent mail → when it went out; future-due → when it is due; else created.
  const primaryKey: MessageDateKey = sent
    ? "sent"
    : due && due.getTime() > now.getTime()
      ? "due"
      : "created";

  return rows
    .map((r) => ({ ...r, primary: r.key === primaryKey, relative: relativeAr(r.at, now) }))
    .sort((a, b) => Number(b.primary) - Number(a.primary));
}
