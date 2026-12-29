/**
 * One name = one meaning (live audit 2026-12-29). Surfaces showed competing
 * numbers under the same Arabic word; every counter that can be confused
 * with another carries its definition from here, in MCP payloads and UI
 * labels alike. Definitions describe the EXISTING queries — renaming only,
 * no count changes meaning.
 */
export const COUNTER_DEFINITIONS = {
  /** stats.repliesReceived — performance summary + home. */
  repliesReceived:
    "ردود عملاء حقيقيين وصلت (كل الوقت، بدون ردود شركات بيانات الاختبار، شاملة المؤرشفة/المحذوفة من صندوق الردود)",
  /** Inbox list / get_inbound_emails / search_inbox totals. */
  repliesInboxList:
    "كل الردود الواردة في صندوق الردود كما هي في القائمة، شاملة ردود بيانات الاختبار — لذلك قد تكون أكبر من repliesReceived، والفرق هو ردود الاختبار المستبعدة من عدّاد الأداء",
  /** stats.sentTotal — dashboard/performance. SENT_LANE_STATUSES. */
  sentTotal:
    "رسائل في مسار «مُرسلة» كل الوقت (Queued/Sent/Delivered/Opened/Clicked) — لا تشمل المرتدة/المشتكى منها، وتستبعد بيانات الاختبار",
  /** getSchedule().sentTotal — renamed dispatchedTotal at the source. */
  dispatchedTotal:
    "رسائل خرجت للمزود فعلاً كل الوقت (sentAt مضبوط، شاملة المرتدة/المشتكى منها، تستبعد بيانات الاختبار)",
  /** Deliverability period input.sent (7/30/90 days). */
  deliverabilitySent:
    "رسائل خرجت للمزود فعلاً داخل الفترة (sentAt داخل آخر N يوم، شاملة المرتدة/المشتكى منها، تستبعد بيانات الاختبار) — ليست sentTotal: الفترة محدودة والمرتدة داخلة، فلا تقارن الرقمين مباشرة",
} as const;

export type CounterKey = keyof typeof COUNTER_DEFINITIONS;
