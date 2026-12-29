import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { logOperation } from "./logger";
import { normalizeEmail } from "./email-gate";

/**
 * Test-data flag (2026-12-29). One flag on the COMPANY; opportunities and
 * messages inherit it through their company relation, so there is no
 * second copy to drift. Test rows are excluded BY DEFAULT from stats,
 * counters, hot lists, reports, follow-ups and queues; every service that
 * lists them takes an explicit includeTest (or onlyTest) filter. Nothing
 * is ever deleted by tagging.
 */

/** Where-fragment: real companies only. Spread into a Company where. */
export const NOT_TEST_COMPANY: { isTest: boolean } = { isTest: false };

/** Where-fragment for Opportunity queries: company is not a test company. */
export const NOT_TEST_OPPORTUNITY: { company: { is: { isTest: boolean } } } = { company: { is: { isTest: false } } };

/** Where-fragment for EmailMessage queries: no company, or a real one.
 *  (A message with no company link cannot be proven test data, so it
 *  stays counted — conservative in the direction of real numbers.) */
export const NOT_TEST_EMAIL: {
  OR: Array<{ companyId: null } | { company: { is: { isTest: boolean } } }>;
} = {
  OR: [{ companyId: null }, { company: { is: { isTest: false } } }],
};

/** JourneyTask/ChannelTask rows link by scalar companyId (no relation):
 *  resolve test company ids once, then exclude them. */
export async function testCompanyIds(): Promise<string[]> {
  const rows = await prisma.company.findMany({
    where: { isTest: true }, select: { id: true }, take: 1000,
  }).catch(() => [] as Array<{ id: string }>);
  return rows.map((r) => r.id);
}

const TEST_NAME_AR = /اختبار/;
const TEST_NAME_EN = /(^|[^a-z])(test|testing)([^a-z]|$)/i;

export function isTestName(nameAr?: string | null, nameEn?: string | null): boolean {
  return TEST_NAME_AR.test(nameAr ?? "") || TEST_NAME_EN.test(nameEn ?? "") || TEST_NAME_EN.test(nameAr ?? "");
}

/** The owner's own known addresses, from configuration only (admin login,
 *  reply-forward inbox, sending From) — never hardcoded in code or
 *  migrations, so the rule follows the deployment. */
export async function ownerKnownEmails(): Promise<string[]> {
  const out = new Set<string>();
  const add = (v?: string | null) => {
    const m = /[^\s<>]+@[^\s<>]+/.exec(String(v ?? ""));
    if (m) out.add(normalizeEmail(m[0]));
  };
  add(env.adminEmail);
  add(env.resendFrom);
  add(env.resendReplyTo);
  try {
    const { getFounderForwardEmail, getResendFrom, getResendReplyTo } = await import("./settings");
    add(await getFounderForwardEmail().catch(() => ""));
    add(await getResendFrom().catch(() => ""));
    add(await getResendReplyTo().catch(() => ""));
  } catch { /* settings unavailable — env values still apply */ }
  return [...out];
}

export type TestDetection = { isTest: boolean; reason: string | null };

/** Pure detection: explicit test name, or any company email slot / contact
 *  email equal to a known owner address. */
export function detectTestCompany(
  input: {
    nameAr?: string | null; nameEn?: string | null;
    email?: string | null; salesEmail?: string | null;
    procurementEmail?: string | null; adminEmail?: string | null;
    contactEmails?: unknown;
  },
  ownerEmails: string[],
): TestDetection {
  if (isTestName(input.nameAr, input.nameEn)) return { isTest: true, reason: "auto:name_test" };
  const owners = new Set(ownerEmails.map(normalizeEmail));
  const slots = [input.email, input.salesEmail, input.procurementEmail, input.adminEmail];
  const extra = Array.isArray(input.contactEmails)
    ? (input.contactEmails as any[]).map((x) => (typeof x === "string" ? x : x?.value))
    : [];
  for (const v of [...slots, ...extra]) {
    if (v && owners.has(normalizeEmail(String(v)))) return { isTest: true, reason: "auto:owner_email" };
  }
  return { isTest: false, reason: null };
}

/** Manual flag set/clear (owner decision). A manual clear is sticky:
 *  auto-tagging never re-tags a company the owner explicitly cleared. */
export async function setCompanyTestFlag(
  companyId: string,
  isTest: boolean,
  by: string,
  reason?: string,
) {
  const company = await prisma.company.update({
    where: { id: companyId },
    data: {
      isTest,
      isTestReason: isTest ? `manual:${by}${reason ? ` — ${reason}` : ""}` : `manual_clear:${by}`,
      isTestMarkedAt: new Date(),
    } as any,
  });
  await logOperation({
    tool: "company.set_test_flag", source: "ui",
    summary: `${isTest ? "وُسمت كبيانات اختبار" : "أُزيل وسم الاختبار عن"}: ${company.nameAr || company.nameEn} بواسطة ${by} — تخرج من الإحصائيات والطوابير افتراضياً، بلا حذف`,
    detail: { companyId, isTest, by, reason: reason ?? null },
  }).catch(() => {});
  return company;
}

/**
 * Conservative backfill for EXISTING data (safe to run repeatedly):
 * tags a company only when (a) its name explicitly says اختبار/test, or
 * (b) a known owner address appears as its email slot/contact email, or
 * (c) a known owner address sent it an inbound reply. Manually cleared
 * companies are never re-tagged. dryRun reports without writing.
 */
export async function tagKnownTestData(opts: { dryRun?: boolean; by?: string } = {}) {
  const owners = await ownerKnownEmails();
  const companies = await prisma.company.findMany({
    where: { isTest: false },
    select: {
      id: true, nameAr: true, nameEn: true, email: true, salesEmail: true,
      procurementEmail: true, adminEmail: true, contactEmails: true, isTestReason: true,
    },
    take: 5000,
  }).catch(() => [] as any[]);

  // Owner addresses seen in inbound replies, mapped to their company.
  const ownerReplyCompanyIds = new Set<string>();
  if (owners.length) {
    const inbound = await prisma.emailMessage.findMany({
      where: { direction: "Inbound", fromEmail: { in: owners }, companyId: { not: null } },
      select: { companyId: true }, take: 1000,
    }).catch(() => [] as Array<{ companyId: string | null }>);
    for (const r of inbound) if (r.companyId) ownerReplyCompanyIds.add(r.companyId);
  }

  const tagged: Array<{ companyId: string; name: string; reason: string }> = [];
  for (const c of companies as any[]) {
    if (String(c.isTestReason ?? "").startsWith("manual_clear")) continue;
    const detected = detectTestCompany(c, owners);
    const reason = detected.isTest
      ? detected.reason
      : ownerReplyCompanyIds.has(c.id)
        ? "auto:owner_reply"
        : null;
    if (!reason) continue;
    tagged.push({ companyId: c.id, name: c.nameAr || c.nameEn, reason });
    if (!opts.dryRun) {
      await prisma.company.update({
        where: { id: c.id },
        data: { isTest: true, isTestReason: reason, isTestMarkedAt: new Date() } as any,
      }).catch(() => {});
    }
  }
  if (!opts.dryRun && tagged.length) {
    await logOperation({
      tool: "company.tag_known_test_data", source: "system",
      summary: `وُسمت ${tagged.length} شركة كبيانات اختبار (اسم اختبار/بريد مالك معروف) — بلا حذف، وتخرج من الإحصائيات افتراضياً`,
      detail: { tagged, by: opts.by ?? "system" },
    }).catch(() => {});
  }
  return { dryRun: !!opts.dryRun, ownerEmailsChecked: owners.length, taggedCount: tagged.length, tagged };
}
