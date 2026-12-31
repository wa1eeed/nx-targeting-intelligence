/**
 * Canonical main-sector taxonomy for filters (owner 2026-12-31).
 *
 * Raw `sector` values are activity descriptions («وساطة عقارية») —
 * preserved in `sectorRaw`. The sector filter groups them under main
 * sectors including «أخرى». Cities are NOT unified (owner
 * clarification 2026-12-31): stored city values stay as provided and
 * the city dropdown searches the stored values themselves.
 * Mapping lives here in code (documented in docs/UX-STANDARD.md);
 * no data is rewritten or deleted.
 */

export const OTHER = "أخرى";

export type FacetOption = {
  /** Canonical value written to the URL param. */
  value: string;
  label: string;
  count: number;
  /** Search aliases (Arabic + English + raw variants). */
  aliases: string[];
  /** Distinct raw values this canonical group covers. */
  rawValues: string[];
};

/** Arabic-insensitive comparison key: diacritics, hamza/ya/ta variants. */
export function normalizeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[،,؛;()\-_/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* ------------------------------------------------------------------ */
/* Sectors                                                             */
/* ------------------------------------------------------------------ */

/**
 * Ordered keyword rules — first match wins, specific before generic.
 * Keywords are matched against the normalized raw sector/activity.
 */
const SECTOR_RULES: { label: string; keywords: string[] }[] = [
  { label: "عقارات", keywords: ["عقار", "املاك", "وساطه عقاريه", "real estate"] },
  { label: "نقل ومركبات", keywords: ["مركبات", "سحب", "شاحنات", "سيارات", "تشليح", "مزادات السيارات", "نقل ثقيل", "لوابد", "سطحة", "سطحة", "vehicle", "towing"] },
  { label: "مالية وتأمين", keywords: ["تمويل", "تأمين", "تامين", "بنوك", "مصرف", "استثمار", "تحصيل ديون", "استرداد الاصول", "insurance", "finance"] },
  { label: "مقاولات وبناء", keywords: ["مقاولات", "انشاءات", "إنشاءات", "بناء", "تشييد", "contracting", "construction"] },
  { label: "لوجستيات وشحن", keywords: ["لوجست", "شحن", "توصيل", "مستودعات", "تخزين", "logistics", "shipping"] },
  { label: "تقنية واتصالات", keywords: ["تقنيه", "برمج", "معلومات", "اتصالات", "حاسب", "software", "technology"] },
  { label: "صحة وعيادات", keywords: ["طبي", "عياد", "مستشف", "صيدل", "صحي", "اسنان", "clinic", "medical"] },
  { label: "تعليم وتدريب", keywords: ["تعليم", "مدارس", "تدريب", "جامع", "education"] },
  { label: "ضيافة ومطاعم", keywords: ["مطاعم", "مطعم", "فنادق", "فندق", "ضيافه", "مقاهي", "كافيه", "restaurant", "hotel"] },
  { label: "صناعة وتصنيع", keywords: ["صناع", "مصانع", "تصنيع", "manufacturing"] },
  { label: "تجارة وتجزئة", keywords: ["تجاره", "تجزئه", "متاجر", "تسويق وبيع", "retail", "trading"] },
  { label: "طاقة ومرافق", keywords: ["طاقه", "كهرباء", "مياه", "بترول", "غاز", "energy"] },
  { label: "زراعة وأغذية", keywords: ["زراع", "اغذيه", "أغذيه", "دواجن", "food"] },
  { label: "سياحة وسفر", keywords: ["سياحه", "سفر", "طيران", "tourism", "travel"] },
  { label: "إعلام وتسويق", keywords: ["اعلام", "تسويق", "دعايه", "اعلان", "marketing", "media"] },
  { label: "هندسة واستشارات", keywords: ["هندس", "استشارات", "محاماه", "محاسبه", "engineering", "consulting"] },
  { label: "نقل عام", keywords: ["نقل", "transport"] },
];

/** Canonical sector label for a raw sector/activity value. */
export function canonicalSector(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  const key = normalizeKey(v);
  for (const rule of SECTOR_RULES) {
    if (rule.keywords.some((k) => key.includes(normalizeKey(k)))) return rule.label;
  }
  // Unmatched activity descriptions collect under «أخرى»; the raw
  // value is preserved in sectorRaw and listed for review.
  return OTHER;
}

/* ------------------------------------------------------------------ */
/* Facet building                                                      */
/* ------------------------------------------------------------------ */

function buildFacets(
  values: (string | null)[],
  canonicalize: (raw: string) => string | null,
  aliasesFor: (canonical: string) => string[],
): FacetOption[] {
  const map = new Map<string, FacetOption>();
  for (const raw of values) {
    const v = (raw ?? "").trim();
    if (!v) continue;
    const canonical = canonicalize(v);
    if (!canonical) continue;
    let opt = map.get(canonical);
    if (!opt) {
      opt = { value: canonical, label: canonical, count: 0, aliases: aliasesFor(canonical), rawValues: [] };
      map.set(canonical, opt);
    }
    opt.count++;
    if (!opt.rawValues.includes(v)) {
      opt.rawValues.push(v);
      if (!opt.aliases.includes(v)) opt.aliases.push(v);
    }
  }
  return [...map.values()];
}

/** Canonical sectors with counts, most leads first. */
export function sectorFacets(values: (string | null)[]): FacetOption[] {
  return buildFacets(values, canonicalSector, (c) => [c]).sort(
    (a, b) =>
      Number(a.label === OTHER) - Number(b.label === OTHER) ||
      b.count - a.count ||
      a.label.localeCompare(b.label, "ar"),
  );
}

/**
 * Does a raw value belong to the chosen filter value? Accepts the
 * canonical label (new links) and any raw variant (old links).
 */
export function matchesSectorFilter(raw: string | null | undefined, filter: string): boolean {
  if (!raw) return false;
  return canonicalSector(raw) === filter || normalizeKey(raw) === normalizeKey(filter);
}

/** Combobox search: label or any alias, Arabic/English insensitive. */
export function facetMatchesQuery(opt: FacetOption, query: string): boolean {
  const q = normalizeKey(query);
  if (!q) return true;
  return [opt.label, ...opt.aliases].some((a) => normalizeKey(a).includes(q));
}

/* ------------------------------------------------------------------ */
/* Ingestion normalization + backfill planning                         */
/* ------------------------------------------------------------------ */

export type TaxonomyFields = {
  sector?: string;
  sectorRaw?: string;
  activity?: string;
};

/**
 * Normalize sector to a main sector at ingestion (MCP create/update, import,
 * discovery, manual add — all funnel through upsertCompany).
 * Canonical value is stored for filter/search/count accuracy; the
 * raw source value is preserved in sectorRaw, and a detailed
 * raw sector also lands in `activity` when none was supplied.
 */
export function normalizeCompanyTaxonomy(input: {
  sector?: string | null;
  activity?: string | null;
}): TaxonomyFields {
  const out: TaxonomyFields = {};
  const rawSector = (input.sector ?? "").trim();
  if (rawSector) {
    out.sector = canonicalSector(rawSector) ?? OTHER;
    out.sectorRaw = rawSector;
    if (!(input.activity ?? "").trim() && rawSector !== out.sector) out.activity = rawSector;
  }
  return out;
}

export type TaxonomyRow = {
  id: string;
  sector: string | null;
  sectorRaw?: string | null;
  activity?: string | null;
};

export type TaxonomyBackfillPlan = {
  updates: { id: string; data: TaxonomyFields }[];
  /** raw variant -> canonical, with lead count (mapping report). */
  sectorMapping: { raw: string; canonical: string; count: number }[];
  /** Unknown raw values now in «أخرى», for owner review. */
  review: { sectors: { raw: string; count: number }[] };
  changed: number;
  unchanged: number;
};

/**
 * Safe, idempotent backfill plan: canonicalize sector in place,
 * preserve the original raw value in sectorRaw (never
 * deleted), detailed raw sector copied to empty activity. Running it
 * on already-normalized rows yields zero updates.
 */
export function planTaxonomyBackfill(rows: TaxonomyRow[]): TaxonomyBackfillPlan {
  const updates: TaxonomyBackfillPlan["updates"] = [];
  const sectorMap = new Map<string, { raw: string; canonical: string; count: number }>();
  const bump = (m: typeof sectorMap, raw: string, canonical: string) => {
    const k = `${raw}\u0001${canonical}`;
    const cur = m.get(k);
    if (cur) cur.count++;
    else m.set(k, { raw, canonical, count: 1 });
  };
  let unchanged = 0;
  for (const row of rows) {
    const data: TaxonomyFields = {};
    const rawSector = (row.sectorRaw ?? row.sector ?? "").trim();
    if (rawSector) {
      const canonical = canonicalSector(rawSector) ?? OTHER;
      bump(sectorMap, rawSector, canonical);
      if (row.sector !== canonical) data.sector = canonical;
      if (!row.sectorRaw) data.sectorRaw = rawSector;
      if (!(row.activity ?? "").trim() && rawSector !== canonical) data.activity = rawSector;
    }
    if (Object.keys(data).length) updates.push({ id: row.id, data });
    else unchanged++;
  }
  const byCount = (a: { count: number }, b: { count: number }) => b.count - a.count;
  const sectorMapping = [...sectorMap.values()].sort(byCount);
  return {
    updates,
    sectorMapping,
    review: {
      sectors: sectorMapping.filter((m) => m.canonical === OTHER).map(({ raw, count }) => ({ raw, count })),
    },
    changed: updates.length,
    unchanged,
  };
}
