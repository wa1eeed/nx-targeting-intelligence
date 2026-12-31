// ── Claim-evidence gate (owner incident 2026-12-27) ─────────────────────────
// A draft told Al-Aryaf Arab Contracting "we found no official website for
// you" while https://alariafco.com/ was live and indexed. The claim was
// inferred from an empty `website` field + a Muqawil profile that listed no
// site — absence in one registry is not evidence of absence on the web.
//
// This pure evaluator is the single gate run at approval AND at send time
// (bulk approve and journey auto-send inherit it via approveEmail /
// sendApprovedEmail). It blocks three classes of factual claim that have
// embarrassed us or can:
//  1. "no website" claims — hard-blocked when the company record HAS a
//     website, and blocked unless a dated website-check evidence entry
//     (searched domain + search, result recorded in dataSources) exists.
//     An empty website field alone never suffices.
//  2. Website-defect claims (under construction, zero counters, raw code,
//     site unavailable, outdated look) — require a dated evidence entry
//     whose source is the company's own website host and whose note records
//     the observed defect / website check.
//  3. Any personalised factual claim (targetingReason / companyAnalysis
//     present) — requires at least one dated http(s) evidence source on the
//     company (dataSources) or the opportunity (evidence).

export type EvidenceEntry = { source?: unknown; url?: unknown; note?: unknown; date?: unknown; text?: unknown };

export type ClaimEvidenceInput = {
  subject?: string | null;
  body?: string | null;
  targetingReason?: string | null;
  companyAnalysis?: string | null;
  company?: {
    website?: string | null;
    domain?: string | null;
    dataSources?: unknown;
  } | null;
  opportunityEvidence?: unknown;
};

export type ClaimEvidenceResult = { ok: boolean; reasons: string[]; claims: string[] };

const NO_WEBSITE_PATTERNS: RegExp[] = [
  /لم نجد (لكم |لديكم )?(موقعاً|موقعا|موقع)/,
  /لا (يوجد|نرى|يظهر) (لكم )?(موقع|حضور)/,
  /غياب (الموقع|موقعكم|الحضور الرقمي)/,
  /بدون موقع|بلا موقع|لا موقع (رسمي|لكم)/,
  /موقع غير متاح/,
  /\bno (official )?website\b/i,
  /\bwithout a website\b/i,
  /\bhaving no website\b/i,
  /\bno web presence\b/i,
];

const DEFECT_PATTERNS: { id: string; re: RegExp }[] = [
  { id: "under_construction", re: /تحت الإنشاء|قيد الإنشاء|under construction|coming soon/i },
  { id: "zero_counters", re: /عدادات صفرية|صفر (موظف|عميل|مشروع)|0\+? (employees|clients|projects|workers)/i },
  { id: "raw_code", re: /نص برمجي خام|كود خام|raw (code|shortcode)|shortcode/i },
  { id: "site_unavailable", re: /موقعكم (لا يعمل|متعطل|غير متاح)|website (is )?(down|unavailable|not working)/i },
  { id: "outdated_look", re: /طابعاً قديماً|طابع قديم|موقع قديم|outdated (website|look)/i },
];

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

function hostOf(url: string): string | null {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

function entries(raw: unknown): EvidenceEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((e) => e && typeof e === "object") as EvidenceEntry[];
}

function entryUrl(e: EvidenceEntry): string {
  const v = e.source ?? e.url;
  return typeof v === "string" ? v.trim() : "";
}
function entryNote(e: EvidenceEntry): string {
  const v = e.note ?? e.text;
  return typeof v === "string" ? v : "";
}
function entryDated(e: EvidenceEntry): boolean {
  return typeof e.date === "string" && /\d{4}-\d{2}-\d{2}/.test(e.date);
}
function isHttpUrl(u: string): boolean {
  return /^https?:\/\/[^\s]+\.[^\s]+/i.test(u);
}

/** A recorded website check: dated entry whose note says the site/domain was
 *  actually checked (not merely a registry profile that omitted a site). */
function isWebsiteCheck(e: EvidenceEntry): boolean {
  return entryDated(e) && /فحص (الموقع|موقع|النطاق)|تحقق.*(موقع|نطاق)|website check|checked (the )?(website|domain)/i.test(entryNote(e));
}

export function evaluateClaimEvidence(input: ClaimEvidenceInput): ClaimEvidenceResult {
  const text = stripHtml([input.subject, input.body, input.targetingReason, input.companyAnalysis].filter(Boolean).join(" \n "));
  const reasons: string[] = [];
  const claims: string[] = [];
  const company = input.company ?? null;
  const sources = [...entries(company?.dataSources), ...entries(input.opportunityEvidence)];
  const website = (company?.website ?? "").trim();

  // 1. No-website claim.
  if (NO_WEBSITE_PATTERNS.some((re) => re.test(text))) {
    claims.push("no_website");
    if (website) {
      reasons.push(
        `claim_contradicted: الرسالة تدعي غياب موقع رسمي بينما سجل العميل المحتمل فيه موقع ${website} — صحح الادعاء بعد فحص الموقع فعلياً، لا تعتمد ولا ترسل.`,
      );
    } else if (!sources.some(isWebsiteCheck)) {
      reasons.push(
        "claim_evidence_missing: ادعاء «لا موقع رسمي» بلا دليل فحص موقع موثق بتاريخ في مصادر العميل المحتمل (فحص النطاق والبحث عنه وتسجيل النتيجة). غياب الموقع من ملف مقاول أو حقل فارغ ليس دليلاً.",
      );
    }
  }

  // 2. Website-defect claims need dated evidence from the site itself.
  for (const defect of DEFECT_PATTERNS) {
    if (!defect.re.test(text)) continue;
    // "موقع غير متاح" inside a no-website sentence is already handled above;
    // a defect claim about their live site still needs site evidence.
    claims.push(`website_defect:${defect.id}`);
    const siteHost = website ? hostOf(website) : company?.domain ? hostOf(company.domain) : null;
    const evidenced = sources.some((e) => {
      if (!entryDated(e)) return false;
      const h = hostOf(entryUrl(e));
      if (!h || !siteHost || h !== siteHost) return false;
      return isWebsiteCheck(e) || defect.re.test(entryNote(e));
    });
    if (!evidenced) {
      reasons.push(
        `claim_evidence_missing: ادعاء عيب في موقع العميل المحتمل (${defect.id}) بلا دليل موثق بتاريخ من موقعه نفسه في مصادر العميل المحتمل — افحص الموقع وسجل ما رأيته أو احذف الادعاء.`,
      );
    }
  }

  // 3. Personalised factual claim needs at least one dated evidence source.
  const hasPersonalClaim = Boolean((input.targetingReason ?? "").trim() || (input.companyAnalysis ?? "").trim());
  if (hasPersonalClaim) {
    claims.push("personalised_claim");
    const evidenced = sources.some((e) => entryDated(e) && isHttpUrl(entryUrl(e)));
    if (!evidenced) {
      reasons.push(
        "claim_evidence_missing: رسالة مخصصة بادعاء عن وضع العميل المحتمل بلا أي مصدر دليل موثق برابط وتاريخ في مصادر العميل المحتمل أو أدلة الفرصة — وثق المصدر أولاً.",
      );
    }
  }

  return { ok: reasons.length === 0, reasons, claims };
}
