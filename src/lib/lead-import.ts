// Lead import ease (owner 2026-12-31): CSV/TSV upload or paste straight
// from Excel, column mapping preview, dedupe + suppression counts BEFORE
// importing, human Arabic errors. Pure logic, unit-tested without a DB.

export type LeadField = "name" | "email" | "phone" | "website" | "city" | "activity";
export const LEAD_FIELDS: { key: LeadField; label: string }[] = [
  { key: "name", label: "الاسم" }, { key: "email", label: "البريد" },
  { key: "phone", label: "الجوال" }, { key: "website", label: "الموقع" },
  { key: "city", label: "المدينة" }, { key: "activity", label: "النشاط" },
];
const HEADER_HINTS: Record<LeadField, string[]> = {
  name: ["name", "company", "الاسم", "العميل", "اسم العميل"],
  email: ["email", "e-mail", "mail", "البريد", "الايميل", "الإيميل", "بريد"],
  phone: ["phone", "mobile", "whatsapp", "الجوال", "الهاتف", "رقم", "واتساب"],
  website: ["website", "site", "url", "domain", "الموقع", "رابط"],
  city: ["city", "المدينة", "مدينة"],
  activity: ["activity", "sector", "industry", "النشاط", "القطاع"],
};

/** Parse CSV or TSV (Excel paste) with quoted cells. First row = headers. */
export function parseDelimited(text: string): { headers: string[]; rows: string[][] } {
  const clean = text.replace(/^\uFEFF/, "").trim();
  if (!clean) return { headers: [], rows: [] };
  const delim = clean.split("\n")[0].includes("\t") ? "\t" : ",";
  const out: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) { row.push(cell.trim()); cell = ""; }
    else if (ch === "\n") { row.push(cell.trim()); cell = ""; if (row.some(Boolean)) out.push(row); row = []; }
    else if (ch !== "\r") cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) out.push(row);
  const [headers = [], ...rows] = out;
  return { headers, rows };
}

/** Guess which column feeds each lead field from header names (ar/en). */
export function guessMapping(headers: string[]): Partial<Record<LeadField, number>> {
  const map: Partial<Record<LeadField, number>> = {};
  headers.forEach((h, i) => {
    const norm = h.trim().toLowerCase();
    for (const f of LEAD_FIELDS) {
      if (map[f.key] == null && HEADER_HINTS[f.key].some((hint) => norm === hint || norm.includes(hint))) {
        map[f.key] = i; break;
      }
    }
  });
  return map;
}

export type ImportRow = Partial<Record<LeadField, string>> & { line: number };
export type ImportPreview = {
  total: number; valid: ImportRow[]; duplicatesInFile: number;
  alreadyInPlatform: number; suppressed: number; errors: string[];
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Validate mapped rows against platform emails + suppression list. */
export function previewImport(
  rows: string[][],
  mapping: Partial<Record<LeadField, number>>,
  known: { existingEmails?: Set<string>; suppressedEmails?: Set<string> } = {},
): ImportPreview {
  const errors: string[] = [];
  if (mapping.name == null && mapping.email == null)
    errors.push("اربط عمود الاسم أو عمود البريد على الأقل عشان نقدر نستورد.");
  const seen = new Set<string>();
  const valid: ImportRow[] = [];
  let duplicatesInFile = 0, alreadyInPlatform = 0, suppressed = 0;
  rows.forEach((cells, idx) => {
    const line = idx + 2;
    const r: ImportRow = { line };
    for (const f of LEAD_FIELDS) {
      const col = mapping[f.key];
      if (col != null) r[f.key] = (cells[col] ?? "").trim();
    }
    if (!r.name && !r.email) { errors.push(`سطر ${line}: ما فيه اسم ولا بريد، بينترك.`); return; }
    if (r.email && !EMAIL_RE.test(r.email)) { errors.push(`سطر ${line}: البريد «${r.email}» شكله غلط، بينترك.`); return; }
    const key = (r.email || r.name || "").toLowerCase();
    if (seen.has(key)) { duplicatesInFile++; return; }
    seen.add(key);
    if (r.email && known.suppressedEmails?.has(r.email.toLowerCase())) { suppressed++; return; }
    if (r.email && known.existingEmails?.has(r.email.toLowerCase())) { alreadyInPlatform++; return; }
    valid.push(r);
  });
  return { total: rows.length, valid, duplicatesInFile, alreadyInPlatform, suppressed, errors: errors.slice(0, 20) };
}

export function importSummaryAr(p: ImportPreview): string {
  return `${p.total} سطر: ${p.valid.length} جاهز للاستيراد، ${p.duplicatesInFile} مكرر داخل الملف، ${p.alreadyInPlatform} موجود عندك أصلاً، ${p.suppressed} في قائمة المنع وما بينستورد، ${p.errors.length} فيه مشكلة.`;
}
