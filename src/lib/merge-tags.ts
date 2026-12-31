/**
 * Merge tags: `{{company}}`, `{{contact}}`, … let a draft or a journey-step
 * template stay generic but go out personalized. Tags are stored raw and
 * resolved only at render/send time, so editing always shows the tag, and the
 * recipient always sees the value.
 */
export type MergeContext = {
  company?: string | null;
  contact?: string | null;
  need?: string | null;
  city?: string | null;
  sector?: string | null;
  brand?: string | null;
  sender?: string | null;
};

export type MergeTag = { key: keyof MergeContext; label: string; example: string };

/** Tags offered in the composer UI (the ones a manager would insert by hand). */
export const MERGE_TAGS: MergeTag[] = [
  { key: "company", label: "اسم العميل المحتمل", example: "شركة نماء" },
  { key: "contact", label: "جهة الاتصال", example: "أ. محمد" },
  { key: "need", label: "حاجة الفرصة", example: "نظام نقل" },
  { key: "city", label: "المدينة", example: "الرياض" },
  { key: "sector", label: "القطاع", example: "تقنية" },
];

const TAG_RE = /\{\{\s*(company|contact|need|city|sector|brand|sender)\s*\}\}/gi;

/** Replace every known `{{tag}}` in `text` using `ctx`. Unknown tags are left
 *  untouched; an empty contact falls back to the company name. */
export function applyMergeTags(text: string | null | undefined, ctx: MergeContext): string {
  if (!text) return text ?? "";
  return text.replace(TAG_RE, (_m, raw: string) => {
    const key = raw.toLowerCase() as keyof MergeContext;
    let v = ctx[key];
    if (key === "contact" && !v) v = ctx.company || "فريقكم الكريم";
    return (v ?? "").toString().trim();
  });
}

/** Does the text contain at least one merge tag? (used to flag drafts in UI) */
export function hasMergeTags(text: string | null | undefined): boolean {
  if (!text) return false;
  TAG_RE.lastIndex = 0;
  return TAG_RE.test(text);
}

type CompanyLike = { nameAr?: string | null; nameEn?: string | null; city?: string | null; sector?: string | null } | null | undefined;

/** Build a merge context from whatever relations are available on an email. */
export function mergeContextFromEmail(email: {
  company?: CompanyLike;
  contact?: { name?: string | null } | null;
  opportunity?: { need?: string | null } | null;
}, opts?: { brand?: string | null; sender?: string | null }): MergeContext {
  return {
    company: email.company?.nameAr || email.company?.nameEn || null,
    contact: email.contact?.name || null,
    need: email.opportunity?.need || null,
    city: email.company?.city || null,
    sector: email.company?.sector || null,
    brand: opts?.brand || null,
    sender: opts?.sender || null,
  };
}
