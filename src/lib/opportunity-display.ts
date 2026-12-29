/**
 * Short opportunity display name (owner UX standard, 2026-12-29).
 *
 * The card represents the OPPORTUNITY; the company is its context.
 * `need` is a long descriptive sentence and must never appear in full on
 * cards/lists/boards. The display name is derived, stable, one line:
 * product (short) if present, else the need compressed to its first
 * clause. The full need lives only on the opportunity detail page.
 */
export function opportunityDisplayName(o: {
  need?: string | null;
  product?: string | null;
  dealProduct?: string | null;
}): string {
  const product = (o.dealProduct || o.product || "").trim();
  if (product && product.length <= 42) return product;
  const need = (o.need || "").trim().replace(/\s+/g, " ");
  if (!need) return "فرصة بيع";
  // First clause only: cut at sentence/clause separators.
  const clause = need.split(/[—–\-:،؛.·|]/)[0]?.trim() || need;
  const words = clause.split(" ");
  const short = words.length > 6 ? words.slice(0, 6).join(" ") : clause;
  return short.length > 48 ? short.slice(0, 47).trimEnd() + "…" : short;
}

/** Company context line for an opportunity card: name · city/activity. */
export function companyContextLine(c?: {
  nameAr?: string | null;
  nameEn?: string | null;
  city?: string | null;
  sector?: string | null;
} | null): string {
  if (!c) return "—";
  const name = c.nameAr || c.nameEn || "—";
  const extra = c.city || c.sector || "";
  return extra ? `${name} · ${extra}` : name;
}
