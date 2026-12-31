"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseDelimited, guessMapping, previewImport, importSummaryAr, type LeadField } from "@/lib/lead-import";

async function knownEmails() {
  const [companies, suppressed] = await Promise.all([
    prisma.company.findMany({ select: { email: true, salesEmail: true }, take: 20000 }).catch(() => []),
    prisma.suppression.findMany({ select: { email: true }, take: 20000 }).catch(() => []),
  ]);
  const existing = new Set<string>();
  for (const c of companies) for (const e of [c.email, c.salesEmail]) if (e) existing.add(e.toLowerCase());
  return { existingEmails: existing, suppressedEmails: new Set(suppressed.map((s) => s.email.toLowerCase())) };
}

/** Preview only: parse + mapping guess + dedupe/suppression counts. No writes. */
export async function previewLeadImportAction(text: string, mapping?: Partial<Record<LeadField, number>>) {
  if (!(await getSession())) return { ok: false as const, message: "سجل دخولك أول." };
  const { headers, rows } = parseDelimited(String(text ?? "").slice(0, 2_000_000));
  if (!headers.length || !rows.length)
    return { ok: false as const, message: "ما لقينا بيانات. ارفع ملف CSV أو الصق صفوف من Excel ومعها سطر العناوين." };
  const map = mapping ?? guessMapping(headers);
  const preview = previewImport(rows, map, await knownEmails());
  return {
    ok: true as const, headers, mapping: map,
    summary: importSummaryAr(preview),
    counts: { total: preview.total, valid: preview.valid.length, duplicatesInFile: preview.duplicatesInFile, alreadyInPlatform: preview.alreadyInPlatform, suppressed: preview.suppressed },
    errors: preview.errors,
    sample: preview.valid.slice(0, 5),
  };
}

/** Import the valid rows only; suppressed/duplicate/existing never imported. */
export async function importLeadsAction(text: string, mapping: Partial<Record<LeadField, number>>) {
  if (!(await getSession())) return { ok: false as const, message: "سجل دخولك أول." };
  const { rows } = parseDelimited(String(text ?? "").slice(0, 2_000_000));
  const preview = previewImport(rows, mapping, await knownEmails());
  const { upsertCompany } = await import("@/lib/services/companies");
  let imported = 0;
  for (const r of preview.valid.slice(0, 1000)) {
    await upsertCompany({
      nameEn: r.name || r.email || "عميل محتمل",
      email: r.email || undefined, mobile: r.phone || undefined,
      website: r.website || undefined, city: r.city || undefined,
      activity: r.activity || undefined, discoverySource: "استيراد ملف",
    }).then(() => imported++).catch(() => {});
  }
  revalidatePath("/targeting");
  return { ok: true as const, message: `انستورد ${imported} عميل محتمل. ${importSummaryAr(preview)}` };
}
