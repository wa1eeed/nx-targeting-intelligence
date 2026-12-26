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
  Won: "مكسوبة",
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
  { key: "qualified", label: "مؤهّلة فأعلى", statuses: ["Qualified", "Contacted", "Replied", "Meeting", "Quote", "Won"], href: "/opportunities?stage=qualified" },
  { key: "contacted", label: "تم التواصل فأعلى", statuses: ["Contacted", "Replied", "Meeting", "Quote", "Won"], href: "/opportunities?stage=contacted" },
  { key: "replied", label: "ردّ وارد فأعلى", statuses: ["Replied", "Meeting", "Quote", "Won"], href: "/opportunities?stage=replied" },
  { key: "meeting", label: "اجتماع فأعلى", statuses: ["Meeting", "Quote", "Won"], href: "/opportunities?stage=meeting" },
  { key: "quote", label: "عرض سعر فأعلى", statuses: ["Quote", "Won"], href: "/opportunities?stage=quote" },
  { key: "won", label: "مكسوبة", statuses: ["Won"], href: "/opportunities?status=Won" },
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
  "التوقيت غير مناسب",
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
      return "تسجيل «مكسوبة» يتطلب قيمة الصفقة (ر.س) — بدونها تفسد أرقام الإيراد.";
    }
  }
  if (toStatus === "Lost") {
    const reason = (capture.reason ?? "").split(" — ")[0].trim();
    if (!(LOSS_REASONS as readonly string[]).includes(reason)) {
      return "تسجيل «خاسرة» يتطلب سبباً من القائمة — بدونها يفسد تحليل أسباب الخسارة.";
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
  { key: "companies", label: "الشركات المكتشفة", definition: "كل الشركات المسجلة في المنصة.", scope: "كل الوقت", href: "/targeting" },
  { key: "qualifiedActive", label: "الفرص المؤهلة النشطة", definition: "فرص بحالة مؤهلة/تم التواصل/ردّ وارد/اجتماع/عرض سعر — مؤهلة وما زالت تُتابَع.", scope: "الحالة الحالية", href: "/opportunities?stage=qualifiedActive" },
  { key: "qualifiedPlus", label: "مؤهّلة فأعلى (قمع)", definition: "كل فرصة بلغت التأهيل أو تجاوزته، شاملة المكسوبة — مرحلة تراكمية في القمع.", scope: "كل الوقت، تراكمي", href: "/opportunities?stage=qualified" },
  { key: "pipeline", label: "قيمة الـ pipeline المفتوح", definition: "مجموع القيم التقديرية للفرص غير المحسومة (ليست مكسوبة ولا خاسرة). تقديرية، ليست إيراداً.", scope: "الحالة الحالية", href: "/opportunities?stage=open" },
  { key: "weighted", label: "القيمة المرجّحة بالتأهيل", definition: "مجموع (القيمة التقديرية × درجة التأهيل٪) للفرص المفتوحة. مؤشر ترتيب، ليس توقع إيراد.", scope: "الحالة الحالية", href: "/opportunities?stage=open" },
  { key: "winAll", label: "الفوز من كل الفرص", definition: "المكسوبة ÷ كل الفرص المسجلة (شاملة المفتوحة).", scope: "كل الوقت", href: "/opportunities?status=Won" },
  { key: "winDecided", label: "الفوز من المحسومة", definition: "المكسوبة ÷ (المكسوبة + الخاسرة) فقط.", scope: "كل الوقت", href: "/opportunities?stage=decided" },
  { key: "replyRate", label: "نسبة الرد", definition: "من بلغوا «ردّ وارد فأعلى» ÷ من بلغوا «تم التواصل فأعلى» (تراكمي، بنفس الوحدة).", scope: "كل الوقت، تراكمي", href: "/opportunities?stage=replied" },
  { key: "awaitingReply", label: "بانتظار الرد", definition: "فرص أُرسل لها بريد (في الطابور/مُرسل/وصل/فُتح/نُقر) ولم يصلها أي رد وارد بعد.", scope: "الحالة الحالية", href: "/opportunities?awaiting=1" },
  { key: "followupDue", label: "متابعات مستحقة", definition: "فرص نشطة (غير محسومة وغير معلقة) موعد متابعتها اليوم أو فات.", scope: "حتى الآن", href: "/opportunities?followupDue=1" },
  { key: "drafts", label: "مسودات ومعتمدة", definition: "رسائل صادرة بحالة مسودة أو معتمدة لم تُرسل بعد — مجموع مسارات تنتظر اعتمادك/جاهزة/محجوبة/غير مولّدة في الطابور.", scope: "الحالة الحالية", href: "/messages" },
  { key: "sent", label: "رسائل مُرسلة", definition: "رسائل صادرة خرجت من الطابور (في الطابور/مُرسلة/وصلت/فُتحت/نُقر عليها) — لا تشمل المرتدة أو الشكاوى أو الفاشلة.", scope: "كل الوقت", href: "/messages?campaignId=__all__&lane=sent" },
  { key: "replies", label: "ردود واردة", definition: "كل الرسائل الواردة المسجلة. ليست «بانتظار المعالجة» — المعالجة تُتابَع من صندوق الوارد.", scope: "كل الوقت", href: "/inbox" },
  { key: "annualRevenue", label: "الإيراد السنوي (قيمة العقود)", definition: "قيم الصفقات المكسوبة موحّدة سنوياً: الشهري×12 + السنوي + مرة واحدة. قيمة عقود، ليست محصّلاً نقدياً.", scope: "كل الصفقات المكسوبة", href: "/insights?tab=revenue" },
  { key: "arr", label: "المتكرّر السنوي (ARR)", definition: "الاشتراكات الشهرية المكسوبة ×12 فقط.", scope: "كل الصفقات المكسوبة", href: "/insights?tab=revenue" },
  { key: "tasksPending", label: "مهام معلقة", definition: "مهام Claude بحالة معلقة لم تُلتقط بعد.", scope: "الحالة الحالية", href: "/tasks?lane=pending" },
  { key: "tasksFailed", label: "مهام فاشلة", definition: "مهام انتهت بفشل وتحتاج إعادة محاولة أو قراراً.", scope: "الحالة الحالية", href: "/tasks?lane=failed" },
];
export const metricDef = (key: string) => METRIC_DICTIONARY.find((m) => m.key === key) ?? null;

/** Extra ?stage= sets the opportunities list understands (beyond funnel). */
export const STAGE_FILTERS: Record<string, { label: string; statuses: readonly string[] }> = {
  qualifiedActive: { label: "مؤهلة نشطة (حتى عرض سعر)", statuses: QUALIFIED_ACTIVE_STATUSES },
  open: { label: "مفتوحة (غير محسومة)", statuses: OPEN_STATUSES },
  decided: { label: "محسومة (مكسوبة + خاسرة)", statuses: TERMINAL_STATUSES },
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
  "يبحث في: الشركات، الفرص، الحملات، المراسلات، صفحات الهبوط، منشورات السوشيال، المهام، وأقسام الإعدادات. لا يبحث داخل نصوص الرسائل الكاملة ولا المرفقات.";

export type SettingsSearchEntry = { title: string; href: string; keywords: string };
export const SETTINGS_SEARCH_ENTRIES: SettingsSearchEntry[] = [
  { title: "الإعدادات — الجدولة والإرسال الآلي", href: "/settings#scheduling", keywords: "جدولة حدود نافذة إرسال تهدئة scheduling limits window" },
  { title: "الإعدادات — ربط Claude (MCP)", href: "/settings#connect", keywords: "mcp claude رمز token ربط" },
  { title: "الإعدادات — البريد وResend", href: "/settings#sending", keywords: "resend بريد نطاق domain from webhook" },
  { title: "الإعدادات — دليل كتابة الرسائل", href: "/settings#writing", keywords: "دليل رسائل كتابة guide" },
  { title: "الإعدادات — دليل صفحات الهبوط", href: "/settings#landing", keywords: "دليل هبوط landing guide" },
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
