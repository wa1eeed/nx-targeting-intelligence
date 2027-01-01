/**
 * One name = one meaning. Owner analysis 2027-01-01: «رسائل طلعت» excluded
 * bounced mail on the dashboard while other pages included it, so the
 * denominator shifted per page. There is now ONE definition everywhere:
 * dispatched = handed to the provider, bounced/complained included;
 * delivered is its own counter. Definitions live here; the status sets
 * live in campaign-metrics.ts (DISPATCHED/DELIVERED_EMAIL_STATUSES).
 */
export const COUNTER_DEFINITIONS = {
  repliesReceived:
    "ردود بشرية حقيقية وصلت (كل الوقت، بدون الردود الآلية وبدون ردود سجلات بيانات الاختبار، شاملة المؤرشفة/المحذوفة من صندوق الردود)",
  repliesInboxList:
    "كل الردود الواردة في صندوق الردود كما هي في القائمة، شاملة الردود الآلية وردود بيانات الاختبار — لذلك قد تكون أكبر من repliesReceived، والفرق هو الآلية وردود الاختبار المستبعدة من عدّاد الأداء",
  /** stats.sentTotal — THE «رسائل طلعت». */
  sentTotal:
    "رسائل طلعت: كل ما خرج للمزود فعلاً (sentAt مضبوط) شاملة المرتدة والمشتكى منها، تستبعد بيانات الاختبار. هذا هو التعريف الوحيد في كل الصفحات — المرتدة طلعت ثم ما وصلت، فتدخل هنا وتخرج من «وصلت»",
  deliveredTotal:
    "رسائل وصلت: تأكد وصولها أو انفتحت أو انضغطت (Delivered/Opened/Clicked)، تستبعد بيانات الاختبار. عدّاد منفصل عن «رسائل طلعت» ولا يحل محله كمقام",
  dispatchedTotal:
    "نفس «رسائل طلعت» بالضبط: خرجت للمزود فعلاً كل الوقت شاملة المرتدة/المشتكى منها، تستبعد بيانات الاختبار",
  deliverabilitySent:
    "رسائل طلعت داخل الفترة (sentAt داخل آخر N يوم، شاملة المرتدة/المشتكى منها، تستبعد بيانات الاختبار) — نفس تعريف sentTotal لكن بفترة محدودة",
  replyRate:
    "نسبة الرد = الردود ÷ الفرص اللي تواصلنا معها فعلاً (طلعت لها رسالة وحدة على الأقل). المقام فرص متواصل معها دائماً، مو عدد الرسائل ولا كل الفرص المؤهلة",
  positiveReplyRate:
    "نسبة الرد الإيجابي = الردود الإيجابية بس (مهتم/سعر/مكالمة/تفاصيل) ÷ الفرص المتواصل معها. الرد المهذب «سنتواصل عند الحاجة» رد، مو رد إيجابي",
} as const;

export type CounterKey = keyof typeof COUNTER_DEFINITIONS;
