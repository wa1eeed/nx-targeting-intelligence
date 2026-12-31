import { promises as dns } from "dns";
import { prisma } from "@/lib/prisma";
import { DISPATCHED_STATUSES } from "./campaign-gates";
import { createNotification } from "./notifications-center";
import { SCHEDULING_DEFAULTS, type SchedulingConfig } from "./scheduling";

/**
 * Pre-send email gate (2026-12-29) + provider-failure classification.
 *
 * The gate runs inside the REAL send path (checkEligibility, which every
 * send — manual, bulk, journey, dispatcher, retry — passes through) and
 * blocks only the dangerous ADDRESS, never the campaign: owner limits
 * (100/day, 20+20/hour, 07:00–15:00 Riyadh), approval modes and message
 * formula v5 are untouched. Every block carries a stable reason code, an
 * Arabic explanation and the next step, so the UI/MCP never invents copy.
 *
 * Rules, in order:
 *  1. Syntax: strict local@domain shape (labels, TLD, lengths).
 *  2. Suppression list: exact address OR a whole-domain entry.
 *  3. Address history: this exact address bounced or complained before.
 *  4. Domain history: repeated bounces from one recipient domain, using
 *     the owner's Settings values (default ≥3 bounces in 90 days AND
 *     bounces ≥50% of everything dispatched to that domain).
 *  5. MX: a CONFIRMED NXDOMAIN (the domain does not exist) blocks. Any
 *     other DNS outcome — timeout, SERVFAIL, no resolver in the
 *     environment — never blocks on its own: unverifiable ≠ invalid.
 *  6. Delivery stop rule (automated sending only): when the recent bounce
 *     or complaint rate crosses the owner's Settings limits, automated
 *     dispatch pauses and a notification explains why. A deliberate manual
 *     owner send still works.
 */

export type GateReasonCode =
  | "invalid_email"
  | "suppressed"
  | "suppressed_domain"
  | "recipient_bounced_before"
  | "recipient_complained_before"
  | "domain_bounce_blocked"
  | "domain_nxdomain"
  | "bounce_guard_stop";

export const GATE_REASON_AR: Record<GateReasonCode, { label: string; nextStep: string }> = {
  invalid_email: {
    label: "صيغة بريد المستلم غير صحيحة",
    nextStep: "صحّح العنوان من مصدره الموثق أو احذفه من بيانات العميل المحتمل، ولا ترسل له.",
  },
  suppressed: {
    label: "العنوان في قائمة الممنوعين من المراسلة",
    nextStep: "لا ترسل له أبداً إلا إذا أزاله المالك بنفسه من قائمة الممنوعين.",
  },
  suppressed_domain: {
    label: "نطاق المستلم كله في قائمة الممنوعين",
    nextStep: "لا ترسل لأي عنوان على هذا النطاق إلا إذا أزاله المالك بنفسه.",
  },
  recipient_bounced_before: {
    label: "هذا العنوان ارتدّ من قبل — صندوقه غير موجود أو يرفض الاستقبال",
    nextStep: "ابحث عن بريد بديل موثق للعميل المحتمل وحدّث بياناته؛ إعادة الإرسال لنفس العنوان تضر سمعة نطاقنا.",
  },
  recipient_complained_before: {
    label: "هذا العنوان اشتكى علينا كرسائل مزعجة من قبل",
    nextStep: "لا تراسله مرة أخرى؛ تواصل مع العميل المحتمل بقناة ثانية إن لزم.",
  },
  domain_bounce_blocked: {
    label: "عناوين نطاق هالعميل المحتمل ترتد بشكل متكرر، فأوقفنا الإرسال له مؤقتاً",
    nextStep: "تحقق من عناوين العميل المحتمل من مصدر رسمي قبل أي محاولة جديدة. تقدر تراجع قاعدة إيقاف النطاق من الإعدادات ← سلامة الإرسال.",
  },
  domain_nxdomain: {
    label: "نطاق المستلم غير موجود أصلاً (NXDOMAIN مؤكد)",
    nextStep: "العنوان مكتوب غلط أو النطاق منتهي — صحّحه من موقعه الرسمي أو احذفه.",
  },
  bounce_guard_stop: {
    label: "أوقفنا الإرسال التلقائي مؤقتاً لأن نسبة الرسائل المرتدة تجاوزت الحد اللي اخترته في الإعدادات",
    nextStep: "راجع العناوين المرتدة ومصادرها، أو عدّل الحد من الإعدادات ← سلامة الإرسال. يرجع الإرسال التلقائي لحاله لما تنزل النسبة تحت الحد.",
  },
};

export function normalizeEmail(raw: string | null | undefined): string {
  return (raw ?? "").trim().toLowerCase();
}

export function emailDomain(raw: string | null | undefined): string | null {
  const e = normalizeEmail(raw);
  const at = e.lastIndexOf("@");
  if (at < 1 || at === e.length - 1) return null;
  return e.slice(at + 1);
}

/** Strict syntax check — stricter than the old single regex: label rules,
 *  length caps, no dot abuse, alphabetic TLD of ≥2. */
export function validateEmailSyntax(raw: string | null | undefined): { ok: boolean; email: string; domain: string | null } {
  const email = normalizeEmail(raw);
  const fail = { ok: false, email, domain: null };
  if (!email || email.length > 254) return fail;
  const parts = email.split("@");
  if (parts.length !== 2) return fail;
  const [local, domain] = parts;
  if (!local || local.length > 64) return fail;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return fail;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return fail;
  if (!domain || domain.length > 253 || domain.includes("..")) return fail;
  const labels = domain.split(".");
  if (labels.length < 2) return fail;
  for (const label of labels) {
    if (!label || label.length > 63) return fail;
    if (!/^[a-z0-9-]+$/.test(label)) return fail;
    if (label.startsWith("-") || label.endsWith("-")) return fail;
  }
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,}$/.test(tld)) return fail;
  return { ok: true, email, domain };
}

// ---------------------------------------------------------------- MX check

export type MxOutcome = "ok" | "nxdomain" | "unknown";
export type MxResolver = {
  resolveMx: (domain: string) => Promise<Array<{ exchange: string; priority: number }>>;
  resolve4: (domain: string) => Promise<string[]>;
};

const defaultMxResolver: MxResolver = {
  resolveMx: (d) => dns.resolveMx(d),
  resolve4: (d) => dns.resolve4(d),
};

const mxCache = new Map<string, { outcome: MxOutcome; expiresAt: number }>();
const MX_TTL_MS: Record<MxOutcome, number> = {
  ok: 6 * 3600000,
  nxdomain: 3600000,
  unknown: 5 * 60000, // a DNS-less environment must not pin "unknown" forever
};

function dnsErrorCode(e: unknown): string {
  return String((e as any)?.code ?? "");
}

/**
 * MX verification that can only ever PROVE a domain dead, never guess:
 *  - MX records exist → ok
 *  - ENOTFOUND (NXDOMAIN) from MX *and* A lookups → nxdomain (confirmed)
 *  - ENODATA (domain exists, no MX) with an A record → ok (implicit MX)
 *  - anything else (timeout, SERVFAIL, ECONNREFUSED, no DNS) → unknown
 */
export async function checkDomainMx(
  domain: string,
  resolver: MxResolver = defaultMxResolver,
  now = Date.now(),
): Promise<MxOutcome> {
  const key = domain.toLowerCase();
  const cached = mxCache.get(key);
  if (cached && cached.expiresAt > now) return cached.outcome;
  let outcome: MxOutcome = "unknown";
  try {
    const mx = await resolver.resolveMx(key);
    if (Array.isArray(mx) && mx.length > 0) outcome = "ok";
    else outcome = await implicitMx(key, resolver);
  } catch (e) {
    const code = dnsErrorCode(e);
    if (code === "ENOTFOUND") outcome = await implicitMx(key, resolver, true);
    else if (code === "ENODATA") outcome = await implicitMx(key, resolver);
    else outcome = "unknown";
  }
  mxCache.set(key, { outcome, expiresAt: now + MX_TTL_MS[outcome] });
  return outcome;
}

async function implicitMx(domain: string, resolver: MxResolver, mxNxdomain = false): Promise<MxOutcome> {
  try {
    const a = await resolver.resolve4(domain);
    return Array.isArray(a) && a.length > 0 ? "ok" : "unknown";
  } catch (e) {
    // Confirmed dead only when BOTH lookups say the name does not exist.
    return mxNxdomain && dnsErrorCode(e) === "ENOTFOUND" ? "nxdomain" : "unknown";
  }
}

// ------------------------------------------- delivery stop rules (Settings)

/** Defaults only. The live values come from Settings
 *  (Setting.operationLimits via parseSchedulingConfig) so the owner can
 *  change every number below from the platform, with no code change. */
export const BOUNCE_GUARD = {
  windowDays: SCHEDULING_DEFAULTS.bounceRateWindowDays,
  maxRatePct: SCHEDULING_DEFAULTS.bounceRateMaxPct,
  minSample: SCHEDULING_DEFAULTS.bounceRateMinSent,
} as const;
export const DOMAIN_BOUNCE_BLOCK = {
  windowDays: SCHEDULING_DEFAULTS.domainBounceWindowDays,
  minBounces: SCHEDULING_DEFAULTS.domainBounceMinCount,
  minBounceSharePct: SCHEDULING_DEFAULTS.domainBounceMinSharePct,
} as const;

export type DeliveryStopSettings = Pick<
  SchedulingConfig,
  | "stopAutomatedOnHighBounce"
  | "bounceRateWindowDays"
  | "bounceRateMaxPct"
  | "bounceRateMinSent"
  | "bounceStopScope"
  | "stopAutomatedOnHighComplaints"
  | "complaintRateMaxPct"
  | "blockRepeatedBounceDomain"
  | "domainBounceWindowDays"
  | "domainBounceMinCount"
  | "domainBounceMinSharePct"
>;

export type BounceGuardState = {
  /** Plain-language name shown to the owner; internal identifiers keep the
   *  older bounce-guard name for compatibility. */
  titleAr: string;
  enabled: boolean;
  scope: "all" | "new_addresses_only";
  windowDays: number;
  sent: number;
  bounced: number;
  bounceRatePct: number;
  minSample: number;
  maxRatePct: number;
  bounceBlocked: boolean;
  complaintsEnabled: boolean;
  complained: number;
  complaintRatePct: number;
  complaintMaxRatePct: number;
  complaintBlocked: boolean;
  /** True when either enabled rule currently stops automated sending. */
  blocked: boolean;
  reasonAr: string | null;
  nextStepAr: string | null;
  settingsAr: string;
};

const pct1 = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);

/** Pure delivery-stop rule. Below the minimum sent count the percentage is
 *  noise (1 bounce of 10 sends = 10% must not stop sending). */
export function evaluateBounceGuard(input: {
  sent: number;
  bounced: number;
  complained?: number;
  settings?: Partial<DeliveryStopSettings>;
}): BounceGuardState {
  const cfg: DeliveryStopSettings = { ...SCHEDULING_DEFAULTS, ...(input.settings ?? {}) };
  const sent = Math.max(0, Math.floor(input.sent));
  const bounced = Math.max(0, Math.floor(input.bounced));
  const complained = Math.max(0, Math.floor(input.complained ?? 0));
  const bounceRatePct = pct1(bounced, sent);
  const complaintRatePct = pct1(complained, sent);
  const enoughSent = sent >= cfg.bounceRateMinSent;
  const bounceBlocked = cfg.stopAutomatedOnHighBounce && enoughSent && bounceRatePct > cfg.bounceRateMaxPct;
  const complaintBlocked =
    cfg.stopAutomatedOnHighComplaints && enoughSent && complaintRatePct >= cfg.complaintRateMaxPct;
  const blocked = bounceBlocked || complaintBlocked;
  const scopeAr = cfg.bounceStopScope === "new_addresses_only"
    ? "الرسائل التلقائية الأولى لعناوين جديدة فقط؛ المتابعات للعناوين اللي وصلتها رسالة قبل تستمر"
    : "كل الرسائل التلقائية";
  const reasonAr = bounceBlocked
    ? `أوقفنا ${scopeAr} مؤقتاً لأن نسبة الرسائل المرتدة آخر ${cfg.bounceRateWindowDays} أيام ${bounceRatePct}% (${bounced} من ${sent})، وهي أعلى من الحد اللي اخترته ${cfg.bounceRateMaxPct}%.`
    : complaintBlocked
      ? `أوقفنا الإرسال التلقائي مؤقتاً لأن نسبة الشكاوى آخر ${cfg.bounceRateWindowDays} أيام ${complaintRatePct}% (${complained} من ${sent})، ووصلت للحد اللي اخترته ${cfg.complaintRateMaxPct}%.`
      : null;
  return {
    titleAr: "إيقاف الإرسال التلقائي إذا ارتفعت الرسائل المرتدة أو الشكاوى",
    enabled: cfg.stopAutomatedOnHighBounce,
    scope: cfg.bounceStopScope,
    windowDays: cfg.bounceRateWindowDays,
    sent,
    bounced,
    bounceRatePct,
    minSample: cfg.bounceRateMinSent,
    maxRatePct: cfg.bounceRateMaxPct,
    bounceBlocked,
    complaintsEnabled: cfg.stopAutomatedOnHighComplaints,
    complained,
    complaintRatePct,
    complaintMaxRatePct: cfg.complaintRateMaxPct,
    complaintBlocked,
    blocked,
    reasonAr,
    nextStepAr: blocked ? GATE_REASON_AR.bounce_guard_stop.nextStep : null,
    settingsAr: cfg.stopAutomatedOnHighBounce
      ? `إذا تجاوزت الرسائل المرتدة ${cfg.bounceRateMaxPct}% من آخر ${cfg.bounceRateWindowDays} أيام، وبعد إرسال ${cfg.bounceRateMinSent} رسالة على الأقل، نوقف ${scopeAr}.`
      : "إيقاف الإرسال بسبب ارتفاع الرسائل المرتدة مقفل من الإعدادات.",
  };
}

/** Pure repeated-domain rule, using the owner's Settings values. One bad
 *  address at a healthy domain (many deliveries) never blocks the domain. */
export function evaluateDomainBounceBlock(input: {
  dispatched: number;
  bounced: number;
  settings?: Partial<DeliveryStopSettings>;
}): boolean {
  const cfg: DeliveryStopSettings = { ...SCHEDULING_DEFAULTS, ...(input.settings ?? {}) };
  if (!cfg.blockRepeatedBounceDomain) return false;
  const dispatched = Math.max(0, Math.floor(input.dispatched));
  const bounced = Math.max(0, Math.floor(input.bounced));
  if (bounced < cfg.domainBounceMinCount || dispatched <= 0) return false;
  return (bounced / dispatched) * 100 >= cfg.domainBounceMinSharePct;
}

async function loadDeliveryStopSettings(): Promise<DeliveryStopSettings> {
  const { getSchedulingConfig } = await import("./settings");
  return getSchedulingConfig();
}

// ------------------------------------------------- provider error taxonomy

export type FailureKind = "structural" | "transient" | "recipient" | "unknown";
export type ProviderFailure = {
  kind: FailureKind;
  code: string;
  labelAr: string;
  nextStepAr: string;
  /** Structural failures are requeueable once the cause is fixed; they
   *  never consumed a real send. */
  requeueable: boolean;
};

const FAILURE_RULES: Array<{ test: RegExp; kind: FailureKind; code: string; labelAr: string; nextStepAr: string }> = [
  {
    test: /domain is not verified|domain.*not verified|verify your domain|domain_not_verified/i,
    kind: "structural", code: "domain_not_verified",
    labelAr: "نطاق الإرسال غير موثق عند مزود البريد",
    nextStepAr: "وثّق النطاق عند المزود (Resend ← Domains) ثم أعد إدراج الرسائل الفاشلة — ما انرسل منها شيء.",
  },
  {
    test: /invalid api key|api key.*(invalid|missing|revoked)|unauthorized|authentication.*failed|invalid_api_key|missing api key|resend_api_key not configured|provider_not_configured/i,
    kind: "structural", code: "invalid_api_key",
    labelAr: "مفتاح مزود البريد غير صالح أو غير مضبوط",
    nextStepAr: "صحّح مفتاح المزود في إعدادات الخادم ثم أعد إدراج الرسائل الفاشلة.",
  },
  {
    test: /from.*(address|email).*(invalid|not allowed|not verified)|invalid.*from|sender.*not (allowed|verified)|no_from_address/i,
    kind: "structural", code: "invalid_from_address",
    labelAr: "بريد الإرسال (From) غير مقبول عند المزود",
    nextStepAr: "اضبط بريد إرسال على نطاق موثق ثم أعد إدراج الرسائل الفاشلة.",
  },
  {
    test: /quota|daily.*limit.*(exceeded|reached)|monthly.*limit|plan.*limit|insufficient.*(credit|balance)|payment required|account.*(suspended|disabled|restricted)/i,
    kind: "structural", code: "provider_quota_or_account",
    labelAr: "حصة أو حساب مزود البريد واقف (حد الخطة/الحساب)",
    nextStepAr: "راجع خطة/حساب المزود وارفع الحد أو فعّل الحساب، ثم أعد إدراج الرسائل الفاشلة.",
  },
  {
    test: /rate limit|too many requests|429/i,
    kind: "transient", code: "provider_rate_limited",
    labelAr: "المزود طلب التهدئة مؤقتاً (Rate limit)",
    nextStepAr: "إعادة المحاولة التلقائية بعد مهلة قصيرة — لا إجراء منك.",
  },
  {
    test: /timeout|timed out|econnreset|econnrefused|enotfound|network|socket|fetch failed|502|503|504|internal server error|service unavailable/i,
    kind: "transient", code: "provider_unreachable",
    labelAr: "تعذر الوصول لمزود البريد مؤقتاً",
    nextStepAr: "إعادة المحاولة التلقائية بعد مهلة قصيرة — لا إجراء منك.",
  },
  {
    test: /invalid.*(to|recipient|email address)|recipient.*invalid|email.*invalid|validation.*email/i,
    kind: "recipient", code: "recipient_invalid",
    labelAr: "المزود رفض عنوان المستلم نفسه كغير صالح",
    nextStepAr: "العنوان أُضيف للممنوعين؛ ابحث عن بريد بديل موثق للعميل المحتمل.",
  },
];

/** Classify a provider send error. Unknown errors stay unknown — they are
 *  never silently treated as structural (requeueable) or recipient faults. */
export function classifyProviderError(error: string | null | undefined): ProviderFailure {
  const text = String(error ?? "");
  for (const rule of FAILURE_RULES) {
    if (rule.test.test(text)) {
      return {
        kind: rule.kind, code: rule.code, labelAr: rule.labelAr, nextStepAr: rule.nextStepAr,
        requeueable: rule.kind === "structural",
      };
    }
  }
  return {
    kind: "unknown", code: "provider_unknown",
    labelAr: "فشل إرسال غير مصنف من المزود",
    nextStepAr: "راجع نص الخطأ الأصلي في تفاصيل الرسالة قبل أي إعادة إدراج.",
    requeueable: false,
  };
}

// ------------------------------------------------------------ DB-backed gate

export type RecipientGateResult = {
  ok: boolean;
  email: string;
  domain: string | null;
  reasons: GateReasonCode[];
  /** Arabic label + next step per reason, same order as reasons. */
  explanations: Array<{ code: GateReasonCode; labelAr: string; nextStepAr: string }>;
  mx: MxOutcome | "skipped";
  domainHistory: { dispatched90d: number; bounced90d: number } | null;
};

const NOT_TEST_EMAIL = {
  OR: [{ companyId: null }, { company: { is: { isTest: false } } }],
} as const;

/**
 * Verify one recipient address against syntax, suppression (address +
 * domain), its own bounce/complaint history, its domain's bounce history,
 * and MX existence. Read-only; the caller records the hold reason.
 */
export async function verifyRecipientBeforeSend(
  rawEmail: string,
  opts: {
    excludeEmailId?: string;
    mxResolver?: MxResolver;
    now?: Date;
    skipMx?: boolean;
    settings?: DeliveryStopSettings;
  } = {},
): Promise<RecipientGateResult> {
  const syntax = validateEmailSyntax(rawEmail);
  const reasons: GateReasonCode[] = [];
  if (!syntax.ok || !syntax.domain) {
    reasons.push("invalid_email");
    return {
      ok: false, email: syntax.email, domain: syntax.domain, reasons,
      explanations: reasons.map((code) => ({ code, labelAr: GATE_REASON_AR[code].label, nextStepAr: GATE_REASON_AR[code].nextStep })),
      mx: "skipped", domainHistory: null,
    };
  }
  const { email, domain } = syntax;
  const now = opts.now ?? new Date();
  const cfg = opts.settings ?? (await loadDeliveryStopSettings().catch(() => SCHEDULING_DEFAULTS));
  const sinceDomain = new Date(now.getTime() - cfg.domainBounceWindowDays * 86400000);

  const [suppressions, addressHistory, domainRows] = await Promise.all([
    prisma.suppression.findMany({
      where: { OR: [{ email }, { email: `*@${domain}` }, { domain }] },
      select: { email: true, domain: true },
    }).catch(() => [] as Array<{ email: string; domain: string | null }>),
    prisma.emailMessage.findMany({
      where: {
        direction: "Outbound", toEmail: email,
        status: { in: ["Bounced", "Complained"] },
        ...(opts.excludeEmailId ? { id: { not: opts.excludeEmailId } } : {}),
      },
      select: { status: true }, take: 20,
    }).catch(() => [] as Array<{ status: string }>),
    prisma.emailMessage.findMany({
      where: {
        direction: "Outbound",
        toEmail: { endsWith: `@${domain}`, mode: "insensitive" },
        sentAt: { gte: sinceDomain },
        status: { in: [...DISPATCHED_STATUSES] },
        AND: [NOT_TEST_EMAIL as any],
        ...(opts.excludeEmailId ? { id: { not: opts.excludeEmailId } } : {}),
      },
      select: { status: true }, take: 5000,
    }).catch(() => [] as Array<{ status: string }>),
  ]);

  if (suppressions.some((s) => s.email === email)) reasons.push("suppressed");
  else if (suppressions.length > 0) reasons.push("suppressed_domain");
  if (addressHistory.some((r) => r.status === "Complained")) reasons.push("recipient_complained_before");
  else if (addressHistory.some((r) => r.status === "Bounced")) reasons.push("recipient_bounced_before");

  const domainHistory = {
    dispatched90d: domainRows.length,
    bounced90d: domainRows.filter((r) => r.status === "Bounced").length,
  };
  if (evaluateDomainBounceBlock({ dispatched: domainHistory.dispatched90d, bounced: domainHistory.bounced90d, settings: cfg })) {
    reasons.push("domain_bounce_blocked");
  }

  let mx: MxOutcome | "skipped" = "skipped";
  if (!opts.skipMx && reasons.length === 0) {
    mx = await checkDomainMx(domain, opts.mxResolver).catch(() => "unknown" as MxOutcome);
    if (mx === "nxdomain") reasons.push("domain_nxdomain");
  }

  return {
    ok: reasons.length === 0,
    email, domain, reasons,
    explanations: reasons.map((code) => ({
      code,
      labelAr: code === "domain_bounce_blocked"
        ? `أوقفنا الإرسال لنطاق هالعميل المحتمل مؤقتاً: ارتدت ${domainHistory.bounced90d} رسالة من ${domainHistory.dispatched90d} أرسلناها له آخر ${cfg.domainBounceWindowDays} يوم.`
        : GATE_REASON_AR[code].label,
      nextStepAr: GATE_REASON_AR[code].nextStep,
    })),
    mx, domainHistory,
  };
}

/** Live delivery-stop state from our own dispatch record, using the
 *  owner's Settings values. Test companies are excluded — a test bounce
 *  must not stop real sending. */
export async function getBounceGuardState(
  now = new Date(),
  settings?: DeliveryStopSettings,
): Promise<BounceGuardState> {
  const cfg = settings ?? (await loadDeliveryStopSettings().catch(() => SCHEDULING_DEFAULTS));
  const since = new Date(now.getTime() - cfg.bounceRateWindowDays * 86400000);
  const rows = await prisma.emailMessage.findMany({
    where: {
      direction: "Outbound", sentAt: { gte: since },
      status: { in: [...DISPATCHED_STATUSES] },
      AND: [NOT_TEST_EMAIL as any],
    },
    select: { status: true }, take: 50000,
  }).catch(() => [] as Array<{ status: string }>);
  return evaluateBounceGuard({
    sent: rows.length,
    bounced: rows.filter((r) => r.status === "Bounced").length,
    complained: rows.filter((r) => r.status === "Complained").length,
    settings: cfg,
  });
}

/** Raise ONE notification per day while automated sending is stopped for
 *  high bounces or complaints, with the plain reason and next step. */
export async function maybeNotifyBounceGuard(state: BounceGuardState, now = new Date()): Promise<boolean> {
  if (!state.blocked) return false;
  const day = now.toISOString().slice(0, 10);
  const res = await createNotification({
    kind: "deliverability",
    title: "أوقفنا الإرسال التلقائي مؤقتاً لارتفاع الرسائل المرتدة أو الشكاوى",
    body: `${state.reasonAr} الخطوة التالية: ${state.nextStepAr}`,
    href: "/settings#deliverability",
    dedupeKey: `delivery-stop:${day}`,
  }).catch(() => ({ created: false }));
  return res.created;
}
