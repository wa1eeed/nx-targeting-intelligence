/** ONE definition for task lanes + counters (owner 2026-12-31).
 *  Sidebar badge, tab count circles and list filters all read from here,
 *  so the numbers can never drift apart. Lanes are mutually exclusive
 *  (except «الكل» which is their sum). */
export const TASK_LANES = [
  { key: "pending", label: "معلقة", statuses: ["Pending"] },
  { key: "running", label: "قيد التنفيذ", statuses: ["Running"] },
  { key: "failed", label: "فشلت — تحتاجك", statuses: ["Failed"] },
  { key: "done", label: "خلصت", statuses: ["Completed", "Cancelled"] },
  { key: "all", label: "الكل", statuses: ["Pending", "Running", "Failed", "Completed", "Cancelled"] },
] as const;

export type TaskLaneKey = (typeof TASK_LANES)[number]["key"];

/** Tasks needing action: waiting to run + failed needing a decision.
 *  Running tasks need nobody; done tasks need nobody. */
export const TASK_NEEDS_ACTION_STATUSES = ["Pending", "Failed"] as const;

export function taskLaneCounts(counts: Record<string, number>): Record<TaskLaneKey, number> {
  const out = {} as Record<TaskLaneKey, number>;
  for (const lane of TASK_LANES) {
    out[lane.key] = lane.statuses.reduce((s, st) => s + (counts[st] ?? 0), 0);
  }
  return out;
}

export function tasksNeedingAction(counts: Record<string, number>): number {
  return TASK_NEEDS_ACTION_STATUSES.reduce((s, st) => s + (counts[st] ?? 0), 0);
}
