/**
 * «تحليل الذكاء الاصطناعي» on the lead page is written FOR US (the user),
 * never as customer-facing outreach copy (owner 2026-12-31 06:20). Fixed
 * structure: وضع العميل المحتمل / الفرصة اللي نقدمها له / الأدلة المؤكدة
 * بمصدرها وتاريخها / وش الخطوة الجاية.
 *
 * Stored legacy text that reads like outreach («اطلعنا على موقعكم…»)
 * is presented honestly under its own label with its source — never
 * silently rewritten into facts it does not contain.
 */

export const LEAD_ANALYSIS_SECTIONS = [
  "وضع العميل المحتمل",
  "الفرصة اللي نقدمها له",
  "الأدلة المؤكدة",
  "وش الخطوة الجاية",
] as const;

/** Instruction given to any AI writing a lead analysis (MCP + in-platform). */
export const LEAD_ANALYSIS_INSTRUCTION =
  "اكتب تحليل العميل المحتمل موجهاً لنا نحن (مستخدم المنصة)، مو نصاً يخاطب العميل. " +
  "أربع فقرات بعناوينها بالضبط: «وضع العميل المحتمل» وش وضعه ونشاطه، " +
  "«الفرصة اللي نقدمها له» وش نقدر نبيعه له وليش، " +
  "«الأدلة المؤكدة» كل معلومة بمصدرها وتاريخها، " +
  "«وش الخطوة الجاية» الإجراء التالي ومتى. " +
  "لا تخاطب العميل بصيغة «موقعكم/شركتكم»، ولا تذكر معلومة بلا مصدر مؤكد.";

export type LeadAnalysisView = {
  /** Sections parsed from stored structured text, in fixed order. */
  sections: { title: string; body: string }[];
  /** Stored text that is not structured (legacy), shown as-is with a label. */
  legacyText: string | null;
  /** True when legacy text addresses the customer (outreach-style). */
  legacyIsOutreachStyle: boolean;
};

const OUTREACH_MARKERS = [
  "اطلعنا على موقعكم", "لاحظنا أن شركتكم", "شركتكم", "موقعكم",
  "يسعدنا", "نتشرف بخدمتكم", "حياكم", "مرحباً بكم",
];

export function parseLeadAnalysis(text: string | null | undefined): LeadAnalysisView {
  const raw = (text ?? "").trim();
  if (!raw) return { sections: [], legacyText: null, legacyIsOutreachStyle: false };

  // Split on the four fixed headings (with or without markdown/#/:).
  const headingRe = new RegExp(
    `(?:^|\\n)\\s*(?:#{1,3}\\s*)?\\*{0,2}(${LEAD_ANALYSIS_SECTIONS.join("|")})\\*{0,2}\\s*[:：]?\\s*`,
    "g",
  );
  const matches = [...raw.matchAll(headingRe)];
  if (matches.length >= 2) {
    const sections = matches.map((m, i) => {
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index ?? raw.length : raw.length;
      return { title: m[1], body: raw.slice(start, end).trim() };
    }).filter((s) => s.body);
    // Present in the fixed owner order regardless of stored order.
    sections.sort(
      (a, b) =>
        LEAD_ANALYSIS_SECTIONS.indexOf(a.title as any) -
        LEAD_ANALYSIS_SECTIONS.indexOf(b.title as any),
    );
    if (sections.length >= 2) return { sections, legacyText: null, legacyIsOutreachStyle: false };
  }

  return {
    sections: [],
    legacyText: raw,
    legacyIsOutreachStyle: OUTREACH_MARKERS.some((m) => raw.includes(m)),
  };
}
