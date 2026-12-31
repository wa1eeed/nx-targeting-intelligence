/** The qualification bar logic: the 3 criteria a company must meet before it
 *  is recorded as an opportunity. "fit" is derived from fitScore; "need" and
 *  "notExcluded" come from Claude's explicit judgment (Company.qualification),
 *  and a company that already has an opportunity counts as fully qualified. */

export const QUAL_THRESHOLD = 60;

export type QualItem = { key: "fit" | "need" | "notExcluded"; label: string; met: boolean; hint: string };

type QualInput = {
  fitScore?: number | null;
  qualification?: unknown;
  hasOpportunity?: boolean;
};

export function opportunityCriteria(input: QualInput): { items: QualItem[]; met: number; total: number } {
  const q = (input.qualification && typeof input.qualification === "object" ? input.qualification : {}) as {
    need?: boolean;
    excluded?: boolean;
    excludeReason?: string;
  };
  const score = input.fitScore ?? 0;
  const has = !!input.hasOpportunity;

  const fit = score >= QUAL_THRESHOLD;
  const need = has || q.need === true;
  const notExcluded = q.excluded !== true;

  const items: QualItem[] = [
    {
      key: "fit",
      label: `ملاءمة كافية (≥ ${QUAL_THRESHOLD})`,
      met: fit,
      hint: `درجة الملاءمة ${score}`,
    },
    {
      key: "need",
      label: "احتياج مؤكد لخدماتنا ومنتجاتنا",
      met: need,
      hint: need ? "مثبت" : "لسا ما تأكد — يحتاج تحقق",
    },
    {
      key: "notExcluded",
      label: "ضمن النطاق (غير مستبعدة)",
      met: notExcluded,
      hint: notExcluded ? "ضمن النطاق" : q.excludeReason || "مستبعدة",
    },
  ];

  return { items, met: items.filter((i) => i.met).length, total: items.length };
}
