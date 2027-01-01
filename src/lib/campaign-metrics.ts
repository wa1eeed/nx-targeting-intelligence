/**
 * Campaign truth layer (owner analysis 2027-01-01).
 *
 * The live numbers exposed six definition failures: stage never advanced
 * on send, pipeline value summed mostly-empty estimates, «رسائل طلعت»
 * excluded bounced mail on some pages, A/B judged clicks on 30/variant,
 * the conversion report only knew landing visits, and the KPIs that
 * decide a campaign (positive replies, meetings, segment, data quality,
 * measurement health) did not exist. Every definition that fixes those
 * lives here, pure and unit-tested, so UI, services and MCP share it.
 */

// ── One «رسائل طلعت» ────────────────────────────────────────────────────────
/** Dispatched = handed to the provider. Bounced/complained DID go out;
 *  excluding them shrank the denominator on some pages only. Queued has
 *  not left yet (sentAt null) and Failed never reached the provider. */
export const DISPATCHED_EMAIL_STATUSES = ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"] as const;
/** Delivered = provider confirmed arrival (or better). Separate counter. */
export const DELIVERED_EMAIL_STATUSES = ["Delivered", "Opened", "Clicked"] as const;

export const isDispatchedStatus = (s: string) => (DISPATCHED_EMAIL_STATUSES as readonly string[]).includes(s);
export const isDeliveredStatus = (s: string) => (DELIVERED_EMAIL_STATUSES as readonly string[]).includes(s);

// ── Stage advances on actual send ───────────────────────────────────────────
/** Stages earlier than «تم التواصل». Only these move on first dispatch;
 *  Replied/Meeting/Quote/Won/Lost/OnHold never regress. */
export const PRE_CONTACTED_STATUSES = ["New", "Qualified"] as const;
export const shouldAdvanceToContacted = (status: string) =>
  (PRE_CONTACTED_STATUSES as readonly string[]).includes(status);

// ── Generic vs named inbox ──────────────────────────────────────────────────
const GENERIC_LOCAL_PARTS = new Set([
  "info", "sales", "admin", "contact", "hello", "support", "office", "mail",
  "enquiry", "enquiries", "inquiry", "inquiries", "hr", "careers", "jobs",
  "procurement", "purchasing", "marketing", "business", "general", "team",
  "service", "services", "customercare", "customer.service", "noreply",
  "no-reply", "webmaster", "postmaster", "accounts", "finance", "billing",
]);
/** Descriptive classification only (info@/sales@/… vs specific address).
 *  Owner 2027-01-01: generic email is fully acceptable, never a gate. */
export function isGenericEmail(email: string | null | undefined): boolean {
  const local = String(email ?? "").trim().toLowerCase().split("@")[0] ?? "";
  if (!local) return false;
  const base = local.split(/[._+-]/)[0];
  return GENERIC_LOCAL_PARTS.has(local) || GENERIC_LOCAL_PARTS.has(base);
}
export const emailKind = (email: string | null | undefined): "generic" | "named" =>
  isGenericEmail(email) ? "generic" : "named";

// ── Honest pipeline value ───────────────────────────────────────────────────
export type PipelineCoverage = {
  openCount: number;
  valuedCount: number;
  /** % of open opportunities that actually carry an estimate. */
  coveragePercent: number;
  pipelineValue: number;
  /** Qualification-weighted sum. NOT a forecast — ranking only. */
  weightedValue: number;
  /** Weighted value is hidden below 50% coverage: it would be arithmetic
   *  on mostly-empty fields dressed as a forecast. */
  showWeighted: boolean;
  label: string;
  note: string;
};
export function pipelineCoverage(
  items: { status: string; estimatedValue?: number | null; qualificationScore?: number | null }[],
): PipelineCoverage {
  const open = items.filter((i) => i.status !== "Won" && i.status !== "Lost");
  const valued = open.filter((i) => (i.estimatedValue ?? 0) > 0);
  const pipelineValue = open.reduce((s, i) => s + (i.estimatedValue ?? 0), 0);
  const weightedValue = open.reduce(
    (s, i) => s + (i.estimatedValue ?? 0) * ((i.qualificationScore ?? 0) / 100), 0);
  const coveragePercent = open.length ? Math.round((valued.length / open.length) * 100) : 0;
  const showWeighted = coveragePercent >= 50;
  return {
    openCount: open.length,
    valuedCount: valued.length,
    coveragePercent,
    pipelineValue: Math.round(pipelineValue),
    weightedValue: Math.round(weightedValue),
    showWeighted,
    label: "قيمة تقديرية (أغلبها غير مدخلة)",
    note: open.length === 0
      ? "ما فيه فرص مفتوحة."
      : `القيمة من ${valued.length} فرصة مدخلة القيمة من ${open.length} مفتوحة (${coveragePercent}%) — الباقي بلا تقدير وينحسب صفر، فالرقم ناقص مو توقع دخل.` +
        (showWeighted
          ? " القيمة المرجحة بدرجة التأهيل للترتيب بس، مو احتمال فوز ولا توقع."
          : " القيمة المرجحة مخفية لأن تغطية القيم أقل من 50% — عرضها يوهم إنها توقع."),
  };
}

// ── Measurement health: zero opens anomaly ──────────────────────────────────
export type MeasurementHealth = {
  delivered48h: number;
  opens48h: number;
  suspect: boolean;
  label: string;
  note: string;
};
/** >=50 delivered in 48h with 0 opens is not a copy result, it is a
 *  tracking/deliverability fault until proven otherwise (Dec 30/31 live:
 *  100 delivered, 0 opens, after 24/100 opened days earlier). Decisions
 *  built on open/no-open steps are unsafe while this fires. */
export function measurementHealth(delivered48h: number, opens48h: number): MeasurementHealth {
  const suspect = delivered48h >= 50 && opens48h === 0;
  return {
    delivered48h, opens48h, suspect,
    label: suspect ? "قياس الفتح مشكوك" : "قياس الفتح طبيعي",
    note: suspect
      ? `وصلت ${delivered48h} رسالة آخر 48 ساعة ولا فتح واحد مسجل — هذا عطل قياس أو وصول، مو نتيجة صياغة. لا تبني قرارات على خطوات «ما انفتحت» ولا توسع الإرسال قبل ما تتحقق من التتبع والوصول فعلياً.`
      : `آخر 48 ساعة: ${delivered48h} وصلت و${opens48h} انفتحت — ما فيه شذوذ قياس ظاهر.`,
  };
}

// ── Campaign KPIs from raw rows (one computation, every surface) ────────────
export type KpiOutbound = {
  status: string;
  sentAt?: Date | string | null;
  openedAt?: Date | string | null;
  clickedAt?: Date | string | null;
  toEmail?: string | null;
  opportunityId?: string | null;
  sector?: string | null;
  activity?: string | null;
  city?: string | null;
};
export type KpiInbound = {
  classification?: string | null; // interested | other | auto_reply | requested_stop
  intent?: string | null;         // price | meeting | details | not_now | …
  opportunityId?: string | null;
};
const pct1 = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);

export type SegmentRow = {
  key: string; sent: number; delivered: number; clicked: number;
  replies: number; positiveReplies: number;
  clickRatePercent: number; replyRatePercent: number; positiveReplyRatePercent: number;
};
function segmentRows(
  outbound: KpiOutbound[], inbound: KpiInbound[],
  keyOf: (o: KpiOutbound) => string,
): SegmentRow[] {
  const map = new Map<string, SegmentRow & { oppIds: Set<string> }>();
  const oppSegment = new Map<string, string>();
  for (const o of outbound) {
    const key = keyOf(o) || "غير محدد";
    const row = map.get(key) ?? {
      key, sent: 0, delivered: 0, clicked: 0, replies: 0, positiveReplies: 0,
      clickRatePercent: 0, replyRatePercent: 0, positiveReplyRatePercent: 0, oppIds: new Set(),
    };
    row.sent++;
    if (isDeliveredStatus(o.status)) row.delivered++;
    if (o.clickedAt || o.status === "Clicked") row.clicked++;
    if (o.opportunityId) { row.oppIds.add(o.opportunityId); oppSegment.set(o.opportunityId, key); }
    map.set(key, row);
  }
  for (const r of inbound) {
    if (!r.opportunityId) continue;
    const key = oppSegment.get(r.opportunityId);
    if (!key) continue;
    const row = map.get(key)!;
    row.replies++;
    if (isPositiveReply(r)) row.positiveReplies++;
  }
  return [...map.values()]
    .map(({ oppIds: _drop, ...row }) => ({
      ...row,
      clickRatePercent: pct1(row.clicked, row.delivered),
      replyRatePercent: pct1(row.replies, row.delivered),
      positiveReplyRatePercent: pct1(row.positiveReplies, row.delivered),
    }))
    .sort((a, b) => b.sent - a.sent);
}

/** Positive = interested classification or a buying intent. A polite
 *  «حفظنا بياناتكم» is a reply, never a positive reply. */
export function isPositiveReply(r: KpiInbound): boolean {
  if (r.classification === "interested") return true;
  return ["price", "meeting", "details"].includes(String(r.intent ?? ""));
}

export const FORMULA_V6_CUTOVER = "2026-12-30T00:00:00+03:00";

export function campaignKpis(input: {
  outbound: KpiOutbound[];          // dispatched only (sentAt set)
  inbound: KpiInbound[];            // real replies (test excluded upstream)
  contactedOpportunities: number;   // distinct opps with a dispatched mail
  meetings: number;                 // opps at Meeting or later
  now?: Date;
}) {
  const out = input.outbound;
  const sent = out.length;
  const delivered = out.filter((o) => isDeliveredStatus(o.status)).length;
  const bounced = out.filter((o) => o.status === "Bounced").length;
  const opened = out.filter((o) => o.openedAt || o.status === "Opened" || o.status === "Clicked").length;
  const clicked = out.filter((o) => o.clickedAt || o.status === "Clicked").length;
  const replies = input.inbound.length;
  const positiveReplies = input.inbound.filter(isPositiveReply).length;
  const generic = out.filter((o) => isGenericEmail(o.toEmail)).length;
  const now = input.now ?? new Date();
  const since48h = now.getTime() - 48 * 3600000;
  const recent = out.filter((o) => o.sentAt && new Date(o.sentAt).getTime() >= since48h);
  const health = measurementHealth(
    recent.filter((o) => isDeliveredStatus(o.status)).length,
    recent.filter((o) => o.openedAt || o.status === "Opened" || o.status === "Clicked").length,
  );
  const cutover = new Date(FORMULA_V6_CUTOVER).getTime();
  const cohort = (rows: KpiOutbound[]) => {
    const d = rows.filter((o) => isDeliveredStatus(o.status)).length;
    const oppIds = new Set(rows.map((o) => o.opportunityId).filter(Boolean));
    const reps = input.inbound.filter((r) => r.opportunityId && oppIds.has(r.opportunityId));
    return {
      sent: rows.length, delivered: d,
      clicked: rows.filter((o) => o.clickedAt || o.status === "Clicked").length,
      replies: reps.length,
      positiveReplies: reps.filter(isPositiveReply).length,
      replyRatePercent: pct1(reps.length, d),
      positiveReplyRatePercent: pct1(reps.filter(isPositiveReply).length, d),
    };
  };
  return {
    sent, delivered, bounced, opened, clicked, replies, positiveReplies,
    contactedOpportunities: input.contactedOpportunities,
    meetings: input.meetings,
    bounceRatePercent: pct1(bounced, sent),
    openRatePercent: pct1(opened, delivered),
    clickRatePercent: pct1(clicked, delivered),
    /** Denominator is contacted opportunities, everywhere — never sent
     *  messages on one page and qualified opps on another. */
    replyRatePercent: pct1(replies, input.contactedOpportunities),
    positiveReplyRatePercent: pct1(positiveReplies, input.contactedOpportunities),
    meetingsPer100Sent: pct1(input.meetings, sent), // pct1 is already per-100
    genericEmailCount: generic,
    genericEmailPercent: pct1(generic, sent),
    expectedBouncePercent: pct1(bounced, sent),
    measurementHealth: health,
    segments: {
      bySectorActivity: segmentRows(out, input.inbound, (o) => o.activity || o.sector || "غير محدد"),
      byCity: segmentRows(out, input.inbound, (o) => o.city || "غير محدد"),
      byEmailKind: segmentRows(out, input.inbound, (o) =>
        isGenericEmail(o.toEmail) ? "بريد عام (info@ ونحوه)" : "بريد شخص/قسم محدد"),
    },
    formulaCohorts: {
      preV6: { label: "قبل صيغة 2026-12-30", ...cohort(out.filter((o) => o.sentAt && new Date(o.sentAt).getTime() < cutover)) },
      v6: { label: "صيغة 2026-12-30 فأحدث", ...cohort(out.filter((o) => o.sentAt && new Date(o.sentAt).getTime() >= cutover)) },
      note: "تقسيم بتاريخ الإرسال لأن الرسالة ما تحمل وسم إصدار صيغة — مقارنة تقريبية، والفرق ما ينسب للصيغة وحدها إذا تغير الاستهداف معها.",
    },
    definitions: {
      sent: "رسائل طلعت = كل ما خرج للمزود فعلاً شاملة المرتدة والمشتكى منها. الواصلة عدّاد منفصل.",
      replyRate: "الردود ÷ الفرص اللي تواصلنا معها فعلاً (طلعت لها رسالة)، مو ÷ كل الفرص ولا ÷ عدد الرسائل.",
      positiveReplyRate: "الردود الإيجابية بس (مهتم/يسأل سعر/يريد مكالمة/يطلب تفاصيل) ÷ الفرص المتواصل معها. الرد المهذب «عند الحاجة» مو إيجابي.",
      meetingsPer100Sent: "اجتماعات فأعلى لكل 100 رسالة طلعت.",
      genericEmailPercent: "نسبة الرسائل لبريد عام مشترك (info@ ونحوه) من كل ما طلع — مؤشر وصفي لتركيبة القائمة فقط، مو بوابة ولا عقوبة.",
    },
  };
}

// ── A/B minimum sample (detectable effect, not a magic 30) ─────────────────
/** Per-variant n to detect a DOUBLING of the rate at 95% confidence /
 *  80% power (two-proportion normal approximation), floored at 200 so a
 *  high baseline can never declare a winner on a handful of sends, and
 *  capped at 5000 (beyond that the honest answer is: this list size
 *  cannot judge this metric — change the metric or the segment, do not
 *  lower the bar). At live baselines: click ~3% needs ~750/variant,
 *  reply ~1% needs ~2300/variant. The old 30/variant was noise. */
export function abMinPerVariant(metric: "click" | "reply", baselineRate?: number): number {
  const baseline = baselineRate && baselineRate > 0 ? baselineRate : metric === "click" ? 0.03 : 0.01;
  const p1 = Math.min(baseline, 0.4), p2 = Math.min(p1 * 2, 0.9);
  const pbar = (p1 + p2) / 2;
  const za = 1.96, zb = 0.84;
  const n = Math.pow(
    za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)), 2,
  ) / Math.pow(p2 - p1, 2);
  return Math.min(5000, Math.max(200, Math.ceil(n)));
}
