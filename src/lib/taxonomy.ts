/**
 * Canonical sector/city taxonomy for filters (owner 2026-12-31).
 *
 * Raw `sector`/`city` values on a lead are activity descriptions and
 * free-text variants («وساطة عقارية», «Riyadh», «الرياض، جدة») — kept
 * untouched on the record. Filters group them under one canonical
 * label with a count, so the dropdown is short and deduplicated.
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
/* Cities                                                              */
/* ------------------------------------------------------------------ */

/** Canonical Arabic city -> aliases (English + spelling variants). */
const CITY_ALIASES: Record<string, string[]> = {
  "الرياض": ["Riyadh", "riyadh"],
  "جدة": ["Jeddah", "jeddah", "Jidda"],
  "مكة المكرمة": ["Makkah", "Mecca", "مكة"],
  "المدينة المنورة": ["Madinah", "Medina", "المدينة"],
  "الدمام": ["Dammam"],
  "الخبر": ["Khobar", "Al Khobar", "Al-Khobar"],
  "الظهران": ["Dhahran"],
  "الأحساء": ["Al Ahsa", "Al-Ahsa", "الاحساء", "الهفوف", "المبرز"],
  "الطائف": ["Taif", "Al Taif"],
  "تبوك": ["Tabuk"],
  "بريدة": ["Buraidah", "القصيم"],
  "خميس مشيط": ["Khamis Mushait"],
  "أبها": ["Abha", "ابها"],
  "حائل": ["Hail"],
  "نجران": ["Najran"],
  "جازان": ["Jazan", "جيزان"],
  "ينبع": ["Yanbu"],
  "الجبيل": ["Jubail", "الجبيل الصناعية"],
  "الخرج": ["Al Kharj", "Kharj"],
  "حفر الباطن": ["Hafar Al Batin"],
  "سكاكا": ["Sakaka"],
  "عرعر": ["Arar"],
  "الباحة": ["Al Bahah"],
  "القطيف": ["Qatif"],
  "الرس": ["Ar Rass"],
  "الزلفي": ["Zulfi"],
  "المجمعة": ["Majmaah"],
  "بيشة": ["Bisha"],
  "سيهات": ["Saihat"],
  "شقراء": ["Shaqra"],
  "البكيرية": ["Bukayriyah"],
  "العُلا": ["AlUla", "Al Ula", "العلا"],
  "الخفجي": ["Khafji"],
  "رفحاء": ["Rafha"],
  "طريف": ["Turaif"],
  "القريات": ["Qurayyat"],
  "دومة الجندل": ["Dumat Al Jandal"],
  "الوجه": ["Al Wajh"],
  "ضباء": ["Duba"],
  "أملج": ["Umluj"],
  "رابغ": ["Rabigh"],
  "الليث": ["Al Lith"],
  "القنفذة": ["Al Qunfudhah"],
  "محايل عسير": ["Mahayil"],
  "بيش": ["Baish"],
  "صبيا": ["Sabya"],
  "أبو عريش": ["Abu Arish"],
  "شرورة": ["Sharurah"],
  "وادي الدواسر": ["Wadi Ad Dawasir"],
  "الدوادمي": ["Dawadmi"],
  "عفيف": ["Afif"],
  "القويعية": ["Quwayiyah"],
  "حوطة بني تميم": ["Hotat Bani Tamim"],
  "المزاحمية": ["Muzahmiyya"],
  "ثادق": ["Thadiq"],
  "حريملاء": ["Huraymila"],
  "رماح": ["Rimah"],
  "الأفلاج": ["Aflaj"],
  "السليل": ["Sulayyil"],
  "عنيزة": ["Unaizah"],
  "البدائع": ["Badaya"],
  "المذنب": ["Mithnab"],
  "رياض الخبراء": ["Riyadh Al Khabra"],
  "الأسياح": ["Asyah"],
  "عيون الجواء": ["Uyun Al Jawa"],
  "النعيرية": ["Nairyah"],
  "قرية العليا": ["Qaryat Al Ulya"],
  "بقيق": ["Buqayq", "Abqaiq"],
  "رأس تنورة": ["Ras Tanura"],
  "صفوى": ["Safwa"],
  "تاروت": ["Tarout"],
  "العيون": ["Al Oyoun"],
  "العمران": ["Al Omran"],
};

/** Top cities surface first, in this order; the rest alphabetical. */
export const TOP_CITIES = [
  "الرياض", "جدة", "مكة المكرمة", "المدينة المنورة", "الدمام",
  "الخبر", "الظهران", "الأحساء", "الطائف", "تبوك", "بريدة",
  "خميس مشيط", "أبها", "حائل", "نجران", "جازان", "ينبع", "الجبيل",
];

const CITY_BY_KEY = new Map<string, string>();
for (const [canonical, aliases] of Object.entries(CITY_ALIASES)) {
  CITY_BY_KEY.set(normalizeKey(canonical), canonical);
  for (const a of aliases) CITY_BY_KEY.set(normalizeKey(a), canonical);
}

/**
 * Canonical Arabic city for a raw value. Composite values
 * («الرياض، جدة، الخبر», «المبرز (الأحساء)») group under the first
 * known city they name; the raw value stays on the lead untouched.
 */
export function canonicalCity(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  const direct = CITY_BY_KEY.get(normalizeKey(v));
  if (direct) return direct;
  // Composite / annotated: first known city named in the string wins.
  const key = ` ${normalizeKey(v)} `;
  let best: { city: string; at: number } | null = null;
  for (const [aliasKey, canonical] of CITY_BY_KEY) {
    const at = key.indexOf(` ${aliasKey} `);
    if (at >= 0 && (!best || at < best.at)) best = { city: canonical, at };
  }
  if (best) return best.city;
  // Unknown city: «أخرى» bucket, raw preserved in cityRaw for review.
  return OTHER;
}

export function cityAliases(canonical: string): string[] {
  return [canonical, ...(CITY_ALIASES[canonical] ?? [])];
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

/** Canonical cities with counts: top cities first, then alphabetical. */
export function cityFacets(values: (string | null)[]): FacetOption[] {
  const topRank = new Map(TOP_CITIES.map((c, i) => [c, i]));
  return buildFacets(values, canonicalCity, cityAliases).sort((a, b) => {
    const ra = topRank.get(a.label);
    const rb = topRank.get(b.label);
    if (a.label === OTHER || b.label === OTHER) return Number(a.label === OTHER) - Number(b.label === OTHER);
    if (ra !== undefined || rb !== undefined) return (ra ?? 999) - (rb ?? 999);
    return a.label.localeCompare(b.label, "ar");
  });
}

/**
 * Does a raw value belong to the chosen filter value? Accepts the
 * canonical label (new links) and any raw variant (old links).
 */
export function matchesSectorFilter(raw: string | null | undefined, filter: string): boolean {
  if (!raw) return false;
  return canonicalSector(raw) === filter || normalizeKey(raw) === normalizeKey(filter);
}

export function matchesCityFilter(raw: string | null | undefined, filter: string): boolean {
  if (!raw) return false;
  const canonicalFilter = canonicalCity(filter) ?? filter;
  return canonicalCity(raw) === canonicalFilter || normalizeKey(raw) === normalizeKey(filter);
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
  city?: string;
  cityRaw?: string;
  activity?: string;
};

/**
 * Normalize sector/city at ingestion (MCP create/update, import,
 * discovery, manual add — all funnel through upsertCompany).
 * Canonical value is stored for filter/search/count accuracy; the
 * raw source value is preserved in sectorRaw/cityRaw, and a detailed
 * raw sector also lands in `activity` when none was supplied.
 */
export function normalizeCompanyTaxonomy(input: {
  sector?: string | null;
  city?: string | null;
  activity?: string | null;
}): TaxonomyFields {
  const out: TaxonomyFields = {};
  const rawSector = (input.sector ?? "").trim();
  if (rawSector) {
    out.sector = canonicalSector(rawSector) ?? OTHER;
    out.sectorRaw = rawSector;
    if (!(input.activity ?? "").trim() && rawSector !== out.sector) out.activity = rawSector;
  }
  const rawCity = (input.city ?? "").trim();
  if (rawCity) {
    out.city = canonicalCity(rawCity) ?? OTHER;
    out.cityRaw = rawCity;
  }
  return out;
}

export type TaxonomyRow = {
  id: string;
  sector: string | null;
  sectorRaw?: string | null;
  city: string | null;
  cityRaw?: string | null;
  activity?: string | null;
};

export type TaxonomyBackfillPlan = {
  updates: { id: string; data: TaxonomyFields }[];
  /** raw variant -> canonical, with lead count (mapping report). */
  sectorMapping: { raw: string; canonical: string; count: number }[];
  cityMapping: { raw: string; canonical: string; count: number }[];
  /** Unknown raw values now in «أخرى», for owner review. */
  review: { sectors: { raw: string; count: number }[]; cities: { raw: string; count: number }[] };
  changed: number;
  unchanged: number;
};

/**
 * Safe, idempotent backfill plan: canonicalize sector/city in place,
 * preserve the original raw value in sectorRaw/cityRaw (never
 * deleted), detailed raw sector copied to empty activity. Running it
 * on already-normalized rows yields zero updates.
 */
export function planTaxonomyBackfill(rows: TaxonomyRow[]): TaxonomyBackfillPlan {
  const updates: TaxonomyBackfillPlan["updates"] = [];
  const sectorMap = new Map<string, { raw: string; canonical: string; count: number }>();
  const cityMap = new Map<string, { raw: string; canonical: string; count: number }>();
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
    const rawCity = (row.cityRaw ?? row.city ?? "").trim();
    if (rawCity) {
      const canonical = canonicalCity(rawCity) ?? OTHER;
      bump(cityMap, rawCity, canonical);
      if (row.city !== canonical) data.city = canonical;
      if (!row.cityRaw) data.cityRaw = rawCity;
    }
    if (Object.keys(data).length) updates.push({ id: row.id, data });
    else unchanged++;
  }
  const byCount = (a: { count: number }, b: { count: number }) => b.count - a.count;
  const sectorMapping = [...sectorMap.values()].sort(byCount);
  const cityMapping = [...cityMap.values()].sort(byCount);
  return {
    updates,
    sectorMapping,
    cityMapping,
    review: {
      sectors: sectorMapping.filter((m) => m.canonical === OTHER).map(({ raw, count }) => ({ raw, count })),
      cities: cityMapping.filter((m) => m.canonical === OTHER).map(({ raw, count }) => ({ raw, count })),
    },
    changed: updates.length,
    unchanged,
  };
}
