/**
 * Business lessons («الدروس»): notes the AI proposes from round results.
 *
 * Mechanism (owner audit 2026-12-31): lessons were appended by MCP
 * `save_business_learning` with no source and immediately fed back into
 * `get_workspace_context`, so AI-written generic notes silently shaped
 * targeting/messages. Now every lesson carries a status:
 *  - `pending`  «اقتراح غير معتمد» — proposed by the AI (or legacy rows
 *    saved before statuses existed). NOT applied anywhere.
 *  - `approved` — owner approved it in «تعليمات واردة»; only these reach the
 *    workspace context the AI reads before targeting/writing.
 *  - `rejected` — owner rejected it; kept for the record, never applied.
 */

export type LessonStatus = "pending" | "approved" | "rejected";

export type Lesson = {
  note: string;
  context: string | null;
  at: string;
  /** Where it came from, e.g. «رد عميل محتمل», «نتيجة جولة 30 ديسمبر». */
  source: string | null;
  /** 0..100 when the proposer stated one; null = not stated. */
  confidence: number | null;
  status: LessonStatus;
};

export const LESSON_STATUS_AR: Record<LessonStatus, string> = {
  pending: "مقترحة — تنتظر قرارك، ما تنطبق",
  approved: "معتمدة — تنطبق في الشغل الجاي",
  rejected: "مرفوضة — ما تنطبق",
};

/** Normalize a stored JSON row; legacy rows without status are pending. */
export function normalizeLesson(raw: unknown): Lesson | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const note = String(r.note ?? "").trim();
  if (!note) return null;
  const status: LessonStatus =
    r.status === "approved" || r.status === "rejected" ? r.status : "pending";
  const confidence =
    typeof r.confidence === "number" && Number.isFinite(r.confidence)
      ? Math.max(0, Math.min(100, Math.round(r.confidence)))
      : null;
  return {
    note: note.slice(0, 2000),
    context: r.context ? String(r.context).slice(0, 500) : null,
    at: typeof r.at === "string" && r.at ? r.at : new Date().toISOString(),
    source: r.source ? String(r.source).slice(0, 300) : null,
    confidence,
    status,
  };
}

export function normalizeLessons(raw: unknown): Lesson[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeLesson).filter((l): l is Lesson => l !== null);
}

/** Only owner-approved lessons may shape targeting or messages. */
export function approvedLessons(raw: unknown): Lesson[] {
  return normalizeLessons(raw).filter((l) => l.status === "approved");
}

export function pendingLessonCount(raw: unknown): number {
  return normalizeLessons(raw).filter((l) => l.status === "pending").length;
}
