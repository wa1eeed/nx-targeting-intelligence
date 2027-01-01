/**
 * Wave 4 — the ONE metric/status definition layer.
 *
 * Every number the UI shows is defined here exactly once: what it counts,
 * its denominator/scope, and the link that reproduces it (the destination
 * list applies the same filter, so clicking a card shows the rows behind
 * the number). Pure module — no prisma, no React — so it is unit-testable
 * and importable from server, client, and MCP code alike.
 */

// ── One opportunity status model (all nine, everywhere) ─────────────────────
export const OPPORTUNITY_STATUSES = [
  "New",
  "Qualified",
  "Contacted",
  "Replied",
  "Meeting",
  "Quote",
  "Won",
  "Lost",
  "OnHold",
] as const;
export type OpportunityStatusKey = (typeof OPPORTUNITY_STATUSES)[number];

export const OPPORTUNITY_STATUS_LABEL: Record<string, string> = {
  New: "جديدة",
  Qualified: "مؤهلة",
  Contacted: "تم التواصل",
  Replied: "ردّ وارد",
  Meeting: "اجتماع",
  Quote: "عرض سعر",
  Won: "رابحة",
  Lost: "خاسرة",
  OnHold: "معلقة",
};

export const isOpportunityStatus = (s: string): s is OpportunityStatusKey =>
  (OPPORTUNITY_STATUSES as readonly string[]).includes(s);

/** Terminal outcomes — moving here always captures value (Won) or reason (Lost). */
export const TERMINAL_STATUSES = ["Won", "Lost"] as const;
export const isTerminalStatus = (s: string) => s === "Won" || s === "Lost";

/** Open = not decided yet (includes OnHold). The pipeline denominator. */
export const OPEN_STATUSES = ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote", "OnHold"] as const;
/** Actively worked (open minus OnHold) — follow-up-due scope. */
export const ACTIVE_STATUSES = ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote"] as const;
/** «مؤهلة نشطة»: qualified and still being worked, up to Quote. Dashboard card. */
export const QUALIFIED_ACTIVE_STATUSES = ["Qualified", "Contacted", "Replied", "Meeting", "Quote"] as const;

// Cumulative funnel stages: each stage includes every later stage, so counts
// only narrow. `href` reproduces the count via ?stage= on the opportunities
// list (same status set server-side).
export type FunnelStage = {
  key: string;
  label: string;
  statuses: readonly string[] | null; // null = all opportunities
  href: string;
};
export const FUNNEL_STAGES: FunnelStage[] = [
  { key: "opportunities", label: "فرص مسجّلة", statuses: null, href: "/opportunities" },
  { key: "qualified", label: "وصلوا للتأهيل", statuses: ["Qualified", "Contacted", "Replied", "Meeting", "Quote", "Won"], href: "/opportunities?stage=qualified" },
  { key: "contacted", label: "تم التواصلنا معهم", statuses: ["Contacted", "Replied", "Meeting", "Quote", "Won"], href: "/opportunities?stage=contacted" },
  { key: "replied", label: "ردّ وارد فأعلى", statuses: ["Replied", "Meeting", "Quote", "Won"], href: "/opportunities?stage=replied" },
  { key: "meeting", label: "اجتماع فأعلى", statuses: ["Meeting", "Quote", "Won"], href: "/opportunities?stage=meeting" },
  { key: "quote", label: "عرض سعر فأعلى", statuses: ["Quote", "Won"], href: "/opportunities?stage=quote" },
  { key: "won", label: "رابحة", statuses: ["Won"], href: "/opportunities?status=Won" },
];
export const funnelStage = (key: string) => FUNNEL_STAGES.find((s) => s.key === key) ?? null;

/** Cumulative stage counts from a raw status list — one implementation. */
export function funnelCounts(statuses: string[]): { key: string; label: string; count: number; href: string }[] {
  return FUNNEL_STAGES.map((s) => ({
    key: s.key,
    label: s.label,
    href: s.href,
    count: s.statuses === null ? statuses.length : statuses.filter((x) => s.statuses!.includes(x)).length,
  }));
}

export const pctOf = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 100) : 0);
/** Win rate over ALL opportunities (label must say «من كل الفرص»). */
export const winRateAll = (won: number, total: number) => pctOf(won, total);
/** Win rate over DECIDED only (label must say «من المحسومة»). */
export const winRateDecided = (won: number, lost: number) => pctOf(won, won + lost);

// ── Won/lost capture rules (every path: board drag, quick status, edit form,
//    archive, record-deal/loss dialogs, MCP upsert) ─────────────────────────
export const LOSS_REASONS = [
  "السعر مرتفع",
  "الأوقات غير مناسب",
  "اختاروا منافساً",
  "لا حاجة حالياً",
  "لا ردّ / تجاهل",
  "تعذّر الوصول",
  "أخرى",
] as const;

/**
 * Validate an outcome transition. Returns an Arabic error or null.
 * Won needs a recorded deal value (>0 SAR); Lost needs a reason from the
 * fixed set (a free-text note may follow « — »). Re-opening (leaving a
 * terminal status) and non-terminal moves need nothing.
 */
export function validateOutcome(
  toStatus: string,
  capture: { dealValueSar?: number | null; reason?: string | null },
): string | null {
  if (toStatus === "Won") {
    if (!capture.dealValueSar || !Number.isFinite(capture.dealValueSar) || capture.dealValueSar <= 0) {
      return "تسجيل «رابحة» يتطلب قيمة الصفقة (ر.س) — بدونها تفسد أرقام الإيراد.";
    }
  }
  if (toStatus === "Lost") {
    const reason = (capture.reason ?? "").split(" — ")[0].trim();
    if (!(LOSS_REASONS as readonly string[]).includes(reason)) {
      return "تسجيل «خاسرة» يتطلب سبباً من القائمة — بدونها يفسد تحليل ليش خسرنا.";
    }
  }
  return null;
}

// ── Honest slice labels ──────────────────────────────────────────────────────
/** «عرض 50 من 132» when a list is capped; null when everything is shown. */
export function sliceLabel(shown: number, total: number): string | null {
  if (total <= shown) return null;
  return `عرض ${shown} من ${total}`;
}
/** «آخر 50 من 132» for latest-N lists; «كلها (N)» when nothing is hidden. */
export function latestLabel(cap: number, total: number): string {
  return total > cap ? `آخر ${cap} من ${total}` : `كلها (${total})`;
}

// ── Metric dictionary (rendered in the UI; href reproduces the number) ──────
export type MetricDef = {
  key: string;
  label: string;
  definition: string;
  scope: string;
  href: string;
};
export const METRIC_DICTIONARY: MetricDef[] = [
  { key: "companies", label: "عملاء محتملون سجلناهم", definition: "عدد كل العملاء المحتملين الموجودين في المنصة. مثال: الرقم 120 يعني عندك 120 عميل محتمل مسجل.", scope: "من أول ما بديت", href: "/targeting" },
  { key: "qualifiedActive", label: "فرص جاهزة ولسا نشتغل عليها", definition: "فرص تأهلت ولسا ما انتهت: مؤهلة، أو تواصلنا معها، أو ردت، أو عندها اجتماع، أو وصلها عرض سعر. مثال: 10 يعني 10 فرص حية تستاهل متابعتك.", scope: "وضع الفرص الحين", href: "/opportunities?stage=qualifiedActive" },
  { key: "qualifiedPlus", label: "فرص تأهلت أو تقدمت أكثر", definition: "كل فرصة وصلت التأهيل أو تعدته، حتى اللي كسبناها. مثال: 30 يعني 30 فرصة مرت بالتأهيل من أول ما بديت.", scope: "من أول ما بديت، وكل مرحلة تشمل اللي بعدها", href: "/opportunities?stage=qualified" },
  { key: "pipeline", label: "قيمة تقديرية (أغلبها غير مدخلة)", definition: "مجموع القيم التقديرية المدخلة للفرص المفتوحة، مع نسبة التغطية: كم فرصة مدخلة القيمة من كل المفتوحة. اللي بلا تقدير ينحسب صفر، فالرقم ناقص دائماً ومو توقع دخل. مثال: 100 ألف من 10 مدخلة من 300 مفتوحة يعني أغلب الخط بلا تقدير.", scope: "وضع الفرص الحين", href: "/opportunities?stage=open" },
  { key: "weighted", label: "قيمة مرجحة بدرجة التأهيل (للترتيب بس)", definition: "القيمة التقديرية مضروبة في درجة التأهيل — درجة التأهيل مو احتمال فوز. تنخفى إذا تغطية القيم أقل من 50% لأن عرضها يوهم إنها توقع. للترتيب بس، أبداً مو توقع دخل. مثال: فرصة بـ10 آلاف وتأهيلها 50% تنحسب 5 آلاف للترتيب.", scope: "وضع الفرص الحين", href: "/opportunities?stage=open" },
  { key: "winAll", label: "نسبة الكسب من كل الفرص", definition: "الفرص الرابحة مقسومة على كل الفرص المسجلة، حتى اللي لسا مفتوحة. مثال: 5 رابحة من 100 فرصة = 5%.", scope: "من أول ما بديت", href: "/opportunities?status=Won" },
  { key: "winDecided", label: "نسبة الكسب من الفرص المنتهية", definition: "الفرص الرابحة مقسومة على المنتهية بس: الرابحة والخاسرة. مثال: 5 رابحة و5 خاسرة = 50%.", scope: "من أول ما بديت", href: "/opportunities?stage=decided" },
  { key: "replyRate", label: "نسبة اللي ردوا", definition: "الردود مقسومة على الفرص اللي تواصلنا معها فعلاً (طلعت لها رسالة). المقام فرص متواصل معها دائماً — مو عدد الرسائل ولا كل الفرص المؤهلة. مثال: رد 10 من 100 فرصة تواصلنا معها = 10%.", scope: "من أول ما بديت", href: "/opportunities?stage=replied" },
  { key: "positiveReplyRate", label: "نسبة الرد الإيجابي", definition: "الردود الإيجابية بس (مهتم، يسأل عن السعر، يريد مكالمة، يطلب تفاصيل) مقسومة على الفرص المتواصل معها. الرد المهذب «سنتواصل عند الحاجة» رد عادي ومو إيجابي. هذا الرقم اللي يحكم على الحملة، مو أي رد. مثال: رد إيجابي واحد من 300 متواصل معهم = 0.3%.", scope: "من أول ما بديت", href: "/insights" },
  { key: "meetingsPer100", label: "اجتماعات لكل 100 رسالة طلعت", definition: "فرص وصلت اجتماع فأعلى لكل 100 رسالة خرجت للمزود. مثال: 2 يعني كل 100 رسالة تجيب اجتماعين.", scope: "من أول ما بديت", href: "/insights" },
  { key: "genericEmail", label: "نسبة البريد العام", definition: "نسبة الرسائل اللي راحت لبريد عام مشترك مثل info@ من كل ما طلع. مؤشر وصفي لتركيبة القائمة فقط: أغلب الجهات تنشر بريداً عاماً وهو يصل لشخص فيها، فلا بوابة ولا عقوبة عليه. مثال: 93% يعني أغلب القائمة بريد عام، وهذا مقبول.", scope: "من أول ما بديت، وقبل الإرسال من الطابور", href: "/insights" },
  { key: "measurementHealth", label: "صحة قياس الفتح", definition: "إذا وصلت 50 رسالة فأكثر آخر 48 ساعة ولا فتح واحد مسجل، القياس مشكوك: عطل تتبع أو وصول، مو نتيجة صياغة. لا قرارات على خطوات «ما انفتحت» وقتها. مثال: 100 وصلت وصفر فتح يعني القياس مشكوك.", scope: "الوضع الحين — آخر 48 ساعة", href: "/insights" },
  { key: "segmentPerformance", label: "أداء الشرائح", definition: "النتائج مقسمة حسب النشاط والمدينة ونوع البريد (عام أو محدد): طلعت، وصلت، نقر، رد، رد إيجابي. شريحة صغيرة أرقامها ضجيج — لا تحكم قبل عينة كافية. مثال: نقرتان من 357 فرصة ما تحكم على مدينة.", scope: "من أول ما بديت", href: "/insights" },
  { key: "awaitingReply", label: "ننتظر ردهم", definition: "فرص طلعت لها رسالة ولسا ما وصلنا منها أي رد. مثال: 20 يعني 20 فرصة رسالتها طلعت وتنتظر الرد.", scope: "وضع الفرص الحين", href: "/opportunities?awaiting=1" },
  { key: "followupDue", label: "متابعات جاء وقتها", definition: "فرص شغالة موعد متابعتها اليوم أو فات. مثال: 3 يعني 3 متابعات مستحقة الحين.", scope: "لين اليوم", href: "/opportunities?followupDue=1" },
  { key: "drafts", label: "رسائل لسا ما طلعت", definition: "رسائل تنتظر اعتمادك، أو معتمدة وتنتظر موعدها، أو واقفة، أو لسا ما انكتبت. مثال: 15 يعني 15 رسالة داخل المنصة ما طلعت بعد.", scope: "الوضع الحين", href: "/messages" },
  { key: "sent", label: "رسائل طلعت", definition: "كل ما خرج للمزود فعلاً، شاملة المرتدة والمشتكى منها — طلعت ثم ما وصلت. تعريف واحد في كل الصفحات. «وصلت» عدّاد منفصل: تأكد وصولها أو انفتحت أو انضغطت. مثال: 657 طلعت و603 وصلت والفرق مرتدة وغير مؤكدة.", scope: "من أول ما بديت", href: "/messages?campaignId=__all__&tab=sent" },
  { key: "delivered", label: "رسائل وصلت", definition: "تأكد وصولها أو انفتحت أو انضغط رابطها. ما تشمل المرتدة. مقام نسب الفتح والنقر، ومو بديل عن «رسائل طلعت». مثال: 120 فتح من 603 واصلة = 20% تقريباً.", scope: "من أول ما بديت", href: "/messages?campaignId=__all__&tab=sent" },
  { key: "replies", label: "ردود وصلتنا", definition: "كل الردود المسجلة عندنا. مثال: 12 يعني وصلنا 12 رد من أول ما بديت، مو معناها كلها تنتظر ردك.", scope: "من أول ما بديت", href: "/inbox" },
  { key: "annualRevenue", label: "قيمة العقود الرابحة بالسنة", definition: "قيم الصفقات الرابحة محسوبة على سنة: الشهري في 12، زائد السنوي، زائد اللي مرة وحدة. مثال: اشتراك 1000 بالشهر ينحسب 12 ألف. هذي قيمة عقود، مو نقد استلمته.", scope: "من أول ما بديت", href: "/insights?tab=revenue" },
  { key: "arr", label: "دخل الاشتراكات السنوي", definition: "الاشتراكات الشهرية الرابحة مضروبة في 12 بس. مثال: اشتراكات بـ2000 بالشهر = 24 ألف بالسنة.", scope: "من أول ما بديت", href: "/insights?tab=revenue" },
  { key: "tasksPending", label: "مهام معلقة", definition: "مهام تنتظر الذكاء الاصطناعي يلتقطها وينفذها. مثال: 4 يعني 4 مهام بالطابور.", scope: "الوضع الحين", href: "/tasks?lane=pending" },
  { key: "tasksFailed", label: "مهام فشلت", definition: "مهام انتهت بفشل وتحتاج إعادة محاولة أو قرارك. مثال: 1 يعني مهمة وحدة تحتاج نظرك.", scope: "الوضع الحين", href: "/tasks?lane=failed" },
];
export const metricDef = (key: string) => METRIC_DICTIONARY.find((m) => m.key === key) ?? null;

/** Extra ?stage= sets the opportunities list understands (beyond funnel). */
export const STAGE_FILTERS: Record<string, { label: string; statuses: readonly string[] }> = {
  qualifiedActive: { label: "مؤهلة نشطة (حتى عرض سعر)", statuses: QUALIFIED_ACTIVE_STATUSES },
  open: { label: "مفتوحة (غير محسومة)", statuses: OPEN_STATUSES },
  decided: { label: "محسومة (رابحة + خاسرة)", statuses: TERMINAL_STATUSES },
  ...Object.fromEntries(
    FUNNEL_STAGES.filter((s) => s.statuses).map((s) => [s.key, { label: s.label, statuses: s.statuses! }]),
  ),
};

// ── Task queue health (pure; the tasks page + tests share it) ───────────────
export type TaskLike = {
  status: string;
  createdAt: Date | string;
  startedAt?: Date | string | null;
  claimExpiresAt?: Date | string | null;
};
export function taskQueueHealth(tasks: TaskLike[], now = new Date()) {
  const t = now.getTime();
  const counts: Record<string, number> = { Pending: 0, Running: 0, Completed: 0, Failed: 0, Cancelled: 0 };
  let oldestPendingAt: number | null = null;
  let stuck = 0;
  for (const x of tasks) {
    if (x.status in counts) counts[x.status]++;
    if (x.status === "Pending") {
      const c = new Date(x.createdAt).getTime();
      if (oldestPendingAt === null || c < oldestPendingAt) oldestPendingAt = c;
    }
    // Stuck = Running past its claim lease (executor died / never finished).
    if (x.status === "Running" && x.claimExpiresAt && new Date(x.claimExpiresAt).getTime() < t) stuck++;
  }
  return {
    counts,
    total: tasks.length,
    oldestPendingAgeHours: oldestPendingAt === null ? null : Math.max(0, Math.floor((t - oldestPendingAt) / 3600000)),
    stuck,
  };
}

// ── Unified search scope (⌘K and /search share this + services/search) ─────
export const SEARCH_SCOPE_LABEL =
  "يبحث في: العملاء المحتملين، الفرص، الحملات، الرسائل، صفحات العرض، المهام، وأقسام الإعدادات. لا يبحث داخل نصوص الرسائل الكاملة ولا المرفقات.";

export type SettingsSearchEntry = { title: string; href: string; keywords: string };
export const SETTINGS_SEARCH_ENTRIES: SettingsSearchEntry[] = [
  { title: "الإعدادات — الجدولة والإرسال الآلي", href: "/settings#scheduling", keywords: "جدولة حدود نافذة إرسال تهدئة scheduling limits window" },
  { title: "الإعدادات — ربط Claude (MCP)", href: "/settings#connect", keywords: "mcp claude رمز token ربط" },
  { title: "الإعدادات — البريد وResend", href: "/settings#sending", keywords: "resend بريد نطاق domain from webhook" },
  { title: "الإعدادات — قواعد الرسائل والإرسال", href: "/settings#writing", keywords: "قواعد رسائل إرسال كتابة guide" },
  { title: "الإعدادات — قواعد صفحات الهبوط", href: "/settings#landing", keywords: "قواعد هبوط landing guide" },
  { title: "الإعدادات — التخزين (R2)", href: "/settings#storage", keywords: "r2 تخزين storage ملفات" },
  { title: "الإعدادات — الصحة والجاهزية", href: "/settings#setup", keywords: "صحة جاهزية health readiness فحص" },
  { title: "الإعدادات — منطقة الخطر", href: "/settings#danger", keywords: "حذف تصفير reset danger" },
];
export function matchSettingsEntries(q: string): SettingsSearchEntry[] {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return [];
  return SETTINGS_SEARCH_ENTRIES.filter(
    (e) => e.title.toLowerCase().includes(needle) || e.keywords.toLowerCase().includes(needle),
  );
}

/** Saudi phone fragments for search (05…/+9665…/9665… all match the core). */
export function phoneFragments(q: string): string[] {
  const d = q.replace(/\D/g, "");
  if (d.length < 4) return [];
  let core = d;
  if (core.startsWith("00966")) core = core.slice(5);
  else if (core.startsWith("966")) core = core.slice(3);
  core = core.replace(/^0/, "");
  return [...new Set([d, core])].filter((x) => x.length >= 4);
}
