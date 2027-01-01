/**
 * Replies CRM funnel (owner 2027-01-01): the opportunity stage of each
 * inbound reply, as a top funnel bar on ردود العملاء. One definition —
 * the bar counts, the stage filter and each card badge all read this.
 * Classification (مهتم/يحتاج مراجعة/رد آلي) stays a separate filter:
 * it is a property of the message, not a stage in the pipeline.
 */
export type InboxStage = {
  key: string;
  label: string;
  /** Opportunity statuses in this funnel segment; null = no opportunity. */
  statuses: readonly string[] | null;
};

export const INBOX_STAGES: InboxStage[] = [
  { key: "New", label: "جديدة", statuses: ["New"] },
  { key: "Qualified", label: "مؤهلة", statuses: ["Qualified"] },
  { key: "Contacted", label: "تم التواصل", statuses: ["Contacted"] },
  { key: "Replied", label: "ردّ وارد", statuses: ["Replied"] },
  { key: "Meeting", label: "اجتماع", statuses: ["Meeting"] },
  { key: "Quote", label: "عرض سعر", statuses: ["Quote"] },
  { key: "OnHold", label: "معلقة", statuses: ["OnHold"] },
  { key: "Closed", label: "مغلقة", statuses: ["Won", "Lost"] },
  { key: "none", label: "بلا فرصة", statuses: null },
];

export const inboxStage = (key: string | undefined | null): InboxStage | null =>
  INBOX_STAGES.find((s) => s.key === key) ?? null;

/** Funnel segment key for an opportunity status (null opportunity = none). */
export function inboxStageKeyForStatus(status: string | null | undefined): string {
  if (!status) return "none";
  return INBOX_STAGES.find((s) => s.statuses?.includes(status))?.key ?? "none";
}

/** Counts per segment from raw opportunity statuses (null = no opportunity). */
export function inboxStageCounts(statuses: (string | null | undefined)[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of INBOX_STAGES) out[s.key] = 0;
  for (const st of statuses) out[inboxStageKeyForStatus(st)] += 1;
  return out;
}
