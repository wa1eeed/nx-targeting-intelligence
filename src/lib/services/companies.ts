import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { logActivity } from "./activity";
import { assertCampaignNotStopped } from "./campaign-gates";
import { detectTestCompany, ownerKnownEmails, NOT_TEST_COMPANY } from "./test-data";
import { sectorFacets, cityFacets, matchesSectorFilter, matchesCityFilter, normalizeCompanyTaxonomy, planTaxonomyBackfill, OTHER } from "@/lib/taxonomy";

// Fields that count toward the data-completeness indicator.
const COMPLETENESS_FIELDS = [
  "nameEn",
  "nameAr",
  "sector",
  "activity",
  "description",
  "country",
  "city",
  "website",
  "domain",
  "email",
  "salesEmail",
  "phone",
  "mobile",
  "whatsapp",
  "commercialReg",
  "companySize",
] as const;

export function computeCompleteness(c: Record<string, unknown>): number {
  let filled = 0;
  for (const f of COMPLETENESS_FIELDS) {
    const v = c[f];
    if (v !== null && v !== undefined && String(v).trim() !== "") filled++;
  }
  return Math.round((filled / COMPLETENESS_FIELDS.length) * 100);
}

function normalizeDomain(input?: string | null): string | null {
  if (!input) return null;
  let d = input.trim().toLowerCase();
  d = d.replace(/^https?:\/\//, "").replace(/^www\./, "");
  d = d.split("/")[0];
  return d || null;
}

/** True if the company has at least one usable way to reach it. A company with
 *  no contact channel can't be messaged, so it should not be recorded. */
export function hasContactMethod(c: Record<string, any> | null | undefined): boolean {
  if (!c) return false;
  const str = (v: unknown) => typeof v === "string" && v.trim() !== "";
  const direct = [c.email, c.salesEmail, c.procurementEmail, c.adminEmail, c.phone, c.mobile, c.whatsapp, c.whatsappLink, c.contactFormUrl].some(str);
  const arr = (x: unknown) => Array.isArray(x) && x.length > 0;
  const social = c.socialLinks && typeof c.socialLinks === "object" && Object.values(c.socialLinks).some(str);
  return direct || arr(c.contactEmails) || arr(c.contactPhones) || !!social;
}

export type CompanyInput = Partial<{
  nameAr: string;
  nameEn: string;
  sector: string;
  activity: string;
  description: string;
  companySize: string;
  commercialReg: string;
  country: string;
  region: string;
  city: string;
  address: string;
  website: string;
  domain: string;
  email: string;
  salesEmail: string;
  procurementEmail: string;
  adminEmail: string;
  phone: string;
  mobile: string;
  whatsapp: string;
  whatsappLink: string;
  contactEmails: unknown[];
  contactPhones: unknown[];
  socialLinks: Record<string, string>;
  contactFormUrl: string;
  supplierRegUrl: string;
  mapsUrl: string;
  discoverySource: string;
  claudeAnalysis: string;
  fitScore: number;
  fitRating: "Unknown" | "Low" | "Medium" | "High";
  qualification: unknown;
  dataSources: unknown[];
  notes: string;
  campaignId: string;
  id: string;
  /** Explicit test-data flag; absent = auto-detect (test name / owner email). */
  isTest: boolean;
}>;

/**
 * Upsert a company with de-duplication. Matches an existing company by
 * normalized domain, else by (nameEn + country). Only overwrites a field when a
 * non-empty value is supplied, so partial enrichment never erases known data.
 */
export async function upsertCompany(input: CompanyInput) {
  // Stop gate: no discovery/search-add into a stopped campaign.
  if (input.campaignId) {
    const campaign = await prisma.campaign.findUnique({ where: { id: input.campaignId }, select: { status: true } });
    assertCampaignNotStopped(campaign?.status);
  }
  const domain = normalizeDomain(input.domain ?? input.website);

  let existing = null as Awaited<ReturnType<typeof prisma.company.findFirst>> | null;
  if (input.id) {
    existing = await prisma.company.findUnique({ where: { id: input.id } });
  }
  if (!existing && domain) {
    existing = await prisma.company.findFirst({ where: { domain } });
  }
  if (!existing && input.nameEn) {
    existing = await prisma.company.findFirst({
      where: {
        nameEn: { equals: input.nameEn, mode: "insensitive" },
        ...(input.country ? { country: input.country } : {}),
      },
    });
  }

  const data: Prisma.CompanyUncheckedCreateInput | Prisma.CompanyUpdateInput = {};
  const assign = (k: string, v: unknown) => {
    if (v !== undefined && v !== null && !(typeof v === "string" && v.trim() === "")) {
      (data as any)[k] = typeof v === "string" ? v.trim() : v;
    }
  };
  assign("nameAr", input.nameAr);
  assign("nameEn", input.nameEn);
  // Canonical sector/city at ingestion (all write paths funnel here:
  // MCP create/update, import, discovery, manual add). Raw preserved.
  const taxonomy = normalizeCompanyTaxonomy(input);
  assign("sector", taxonomy.sector);
  assign("sectorRaw", taxonomy.sectorRaw);
  assign("activity", input.activity ?? taxonomy.activity);
  assign("description", input.description);
  assign("companySize", input.companySize);
  assign("commercialReg", input.commercialReg);
  assign("country", input.country);
  assign("region", input.region);
  assign("city", taxonomy.city);
  assign("cityRaw", taxonomy.cityRaw);
  assign("address", input.address);
  assign("website", input.website);
  if (domain) (data as any).domain = domain;
  assign("email", input.email);
  assign("salesEmail", input.salesEmail);
  assign("procurementEmail", input.procurementEmail);
  assign("adminEmail", input.adminEmail);
  assign("phone", input.phone);
  assign("mobile", input.mobile);
  assign("whatsapp", input.whatsapp);
  assign("whatsappLink", input.whatsappLink);
  if (input.contactEmails) (data as any).contactEmails = input.contactEmails;
  if (input.contactPhones) (data as any).contactPhones = input.contactPhones;
  if (input.socialLinks) (data as any).socialLinks = input.socialLinks;
  assign("contactFormUrl", input.contactFormUrl);
  assign("supplierRegUrl", input.supplierRegUrl);
  assign("mapsUrl", input.mapsUrl);
  assign("discoverySource", input.discoverySource);
  assign("claudeAnalysis", input.claudeAnalysis);
  if (typeof input.fitScore === "number") (data as any).fitScore = input.fitScore;
  assign("fitRating", input.fitRating);
  if (input.qualification) (data as any).qualification = input.qualification;
  if (input.dataSources) (data as any).dataSources = input.dataSources;
  assign("notes", input.notes);

  // Test-data auto-tag (2026-12-29): explicit flag wins; otherwise a test
  // name or a known owner email tags the company. A manual clear by the
  // owner is sticky and never re-tagged by enrichment.
  if (typeof input.isTest === "boolean") {
    (data as any).isTest = input.isTest;
    (data as any).isTestReason = input.isTest ? "manual:upsert" : "manual_clear:upsert";
    (data as any).isTestMarkedAt = new Date();
  } else if (!existing || !(existing as any).isTest) {
    const manuallyCleared = String((existing as any)?.isTestReason ?? "").startsWith("manual_clear");
    if (!manuallyCleared) {
      const detected = detectTestCompany(
        { ...existing, ...input } as any,
        await ownerKnownEmails().catch(() => [] as string[]),
      );
      if (detected.isTest) {
        (data as any).isTest = true;
        (data as any).isTestReason = detected.reason;
        (data as any).isTestMarkedAt = new Date();
      }
    }
  }

  let company;
  if (existing) {
    company = await prisma.company.update({ where: { id: existing.id }, data });
  } else {
    if (!input.nameEn) throw new Error("nameEn is required to create a company");
    if (!hasContactMethod(data)) {
      throw new Error(
        "company_has_no_contact: لا يُسجَّل عميل محتمل بلا وسيلة تواصل واحدة على الأقل (بريد/هاتف/جوال/واتساب/نموذج تواصل/حساب تواصل اجتماعي).",
      );
    }
    company = await prisma.company.create({
      data: data as Prisma.CompanyUncheckedCreateInput,
    });
  }

  // Link to campaign if provided.
  if (input.campaignId) {
    await prisma.company.update({
      where: { id: company.id },
      data: { campaigns: { connect: { id: input.campaignId } } },
    });
  }

  // Recompute completeness from the persisted row.
  const completeness = computeCompleteness(company as unknown as Record<string, unknown>);
  company = await prisma.company.update({
    where: { id: company.id },
    data: { dataCompleteness: completeness },
  });

  await logActivity({
    type: existing ? "update" : "created",
    summary: existing ? "تحديث بيانات العميل المحتمل" : `أُضيف العميل المحتمل: ${company.nameEn}`,
    companyId: company.id,
  });

  return { company, created: !existing };
}

export async function getCompany(id: string) {
  return prisma.company.findUnique({
    where: { id },
    include: {
      contacts: { orderBy: { createdAt: "desc" } },
      opportunities: { orderBy: { updatedAt: "desc" }, include: { campaign: true } },
      emails: { orderBy: { createdAt: "desc" }, take: 50, include: { campaign: true } },
      activities: { orderBy: { createdAt: "desc" }, take: 50 },
      campaigns: true,
      _count: { select: { emails: true, activities: true, opportunities: true, contacts: true } },
    },
  });
}

export async function deleteCompany(id: string) {
  const c = await prisma.company.findUnique({ where: { id } });
  await prisma.company.delete({ where: { id } });
  return c;
}

export type CompanyBucket = "active" | "qualified" | "archived" | "missing";

/** A company counts as "qualified" when Claude rated it a High/Medium fit or it
 *  already has at least one opportunity. */
function qualifiedWhere(): Prisma.CompanyWhereInput {
  return { OR: [{ fitRating: { in: ["High", "Medium"] } }, { opportunities: { some: {} } }] };
}

const emptyField = (field: keyof Prisma.CompanyWhereInput): Prisma.CompanyWhereInput =>
  ({ OR: [{ [field]: null }, { [field]: "" }] } as Prisma.CompanyWhereInput);

/** A company is unreachable (needs enrichment) when it has no email channel at all
 *  AND no phone/WhatsApp — we cannot target it until a contact is added. */
function missingContactWhere(): Prisma.CompanyWhereInput {
  return {
    AND: [
      emptyField("email"),
      emptyField("salesEmail"),
      emptyField("procurementEmail"),
      emptyField("adminEmail"),
      emptyField("phone"),
      emptyField("mobile"),
      emptyField("whatsapp"),
    ],
  };
}

function buildCompanyWhere(opts: {
  query?: string;
  sector?: string;
  city?: string;
  /** Raw values covered by a canonical sector/city filter (taxonomy). */
  sectorValues?: string[];
  cityValues?: string[];
  country?: string;
  fitRating?: string;
  campaignId?: string;
  /** Filter by provenance snapshot name (survives campaign deletion). */
  sourceCampaignName?: string;
  contacted?: "yes" | "no";
  hasOpportunity?: boolean;
  bucket?: CompanyBucket;
  discoveredToday?: boolean;
  /** Test companies are excluded by default; includeTest shows them too,
   *  onlyTest shows ONLY them (explicit filter for the UI toggle). */
  includeTest?: boolean;
  onlyTest?: boolean;
}): Prisma.CompanyWhereInput {
  const and: Prisma.CompanyWhereInput[] = [];
  if (opts.query) {
    and.push({
      OR: [
        { nameEn: { contains: opts.query, mode: "insensitive" } },
        { nameAr: { contains: opts.query, mode: "insensitive" } },
        { domain: { contains: opts.query, mode: "insensitive" } },
        { sector: { contains: opts.query, mode: "insensitive" } },
        { sectorRaw: { contains: opts.query, mode: "insensitive" } },
        { city: { contains: opts.query, mode: "insensitive" } },
        { cityRaw: { contains: opts.query, mode: "insensitive" } },
      ],
    });
  }
  // Canonical filter -> every raw variant it covers; a filter with no
  // matching raw value matches nothing (never silently everything).
  if (opts.sector) and.push({ sector: { in: opts.sectorValues ?? [opts.sector] } });
  if (opts.city) and.push({ city: { in: opts.cityValues ?? [opts.city] } });
  if (opts.country) and.push({ country: opts.country });
  if (opts.fitRating) and.push({ fitRating: opts.fitRating as any });
  if (opts.campaignId) and.push({ campaigns: { some: { id: opts.campaignId } } });
  if (opts.sourceCampaignName) and.push({ sourceCampaignNames: { array_contains: [opts.sourceCampaignName] } } as any);
  if (opts.contacted === "yes") and.push({ OR: [{ lastContactedAt: { not: null } }, { emails: { some: { direction: "Outbound", status: { in: ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"] } } } }] } as any);
  if (opts.contacted === "no") and.push({ lastContactedAt: null, emails: { none: { direction: "Outbound", status: { in: ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"] } } } } as any);
  if (opts.hasOpportunity !== undefined) and.push(opts.hasOpportunity ? { opportunities: { some: {} } } : { opportunities: { none: {} } });
  if (opts.discoveredToday) {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    and.push({ discoveredAt: { gte: start } });
  }
  if (opts.onlyTest) and.push({ isTest: true } as any);
  else if (!opts.includeTest) and.push(NOT_TEST_COMPANY as any);
  // Bucket: archived shows only archived; everything else is scoped to not-archived.
  and.push({ archived: opts.bucket === "archived" });
  if (opts.bucket === "qualified") and.push(qualifiedWhere());
  if (opts.bucket === "missing") and.push(missingContactWhere());
  return and.length ? { AND: and } : {};
}

export async function searchCompanies(opts: {
  query?: string;
  sector?: string;
  city?: string;
  country?: string;
  fitRating?: string;
  campaignId?: string;
  sourceCampaignName?: string;
  contacted?: "yes" | "no";
  hasOpportunity?: boolean;
  bucket?: CompanyBucket;
  discoveredToday?: boolean;
  includeTest?: boolean;
  onlyTest?: boolean;
  take?: number;
  skip?: number;
  orderBy?: "recent" | "fit" | "completeness";
}) {
  // Resolve canonical sector/city filters to the raw variants present
  // in the data (old links with a raw variant keep working too).
  let sectorValues: string[] | undefined;
  let cityValues: string[] | undefined;
  if (opts.sector || opts.city) {
    const rows = await prisma.company.findMany({
      select: { sector: true, city: true },
      distinct: ["sector", "city"],
    });
    if (opts.sector) sectorValues = [...new Set(rows.map((r) => r.sector).filter((v): v is string => !!v && matchesSectorFilter(v, opts.sector!)))];
    if (opts.city) cityValues = [...new Set(rows.map((r) => r.city).filter((v): v is string => !!v && matchesCityFilter(v, opts.city!)))];
  }
  const where = buildCompanyWhere({ ...opts, sectorValues, cityValues });

  const orderBy: Prisma.CompanyOrderByWithRelationInput =
    opts.orderBy === "fit"
      ? { fitScore: "desc" }
      : opts.orderBy === "completeness"
        ? { dataCompleteness: "asc" }
        : { updatedAt: "desc" };

  const take = Math.min(opts.take ?? 25, 100);
  const [items, total] = await Promise.all([
    prisma.company.findMany({
      where,
      orderBy,
      take,
      skip: opts.skip ?? 0,
      include: {
        _count: { select: { opportunities: true, contacts: true } },
        campaigns: { select: { id: true, name: true }, take: 3 },
      },
    }),
    prisma.company.count({ where }),
  ]);
  return { items, total, take, skip: opts.skip ?? 0 };
}

/** Filter facets + tab counts for the companies directory. */

export async function getCompanyFacets() {
  const [rows, activeCount, qualifiedCount, archivedCount, missingCount, contactedCount, hasOppCount] = await Promise.all([
    prisma.company.findMany({ where: { archived: false, ...NOT_TEST_COMPANY } as any, select: { sector: true, city: true } }),
    prisma.company.count({ where: { archived: false, ...NOT_TEST_COMPANY } as any }),
    prisma.company.count({ where: { AND: [{ archived: false }, NOT_TEST_COMPANY, qualifiedWhere()] } as any }),
    prisma.company.count({ where: { archived: true, ...NOT_TEST_COMPANY } as any }),
    prisma.company.count({ where: { AND: [{ archived: false }, NOT_TEST_COMPANY, missingContactWhere()] } as any }),
    prisma.company.count({ where: buildCompanyWhere({ contacted: "yes" }) }),
    prisma.company.count({ where: buildCompanyWhere({ hasOpportunity: true }) }),
  ]);
  return {
    sectors: sectorFacets(rows.map((r) => r.sector)),
    cities: cityFacets(rows.map((r) => r.city)),
    counts: { active: activeCount, qualified: qualifiedCount, archived: archivedCount, missing: missingCount, contacted: contactedCount, neverContacted: activeCount - contactedCount, hasOpportunity: hasOppCount },
  };
}

/** Archive / restore a company (manual lifecycle). */
export async function setCompanyArchived(id: string, archived: boolean, reason?: string) {
  const c = await prisma.company.update({
    where: { id },
    data: { archived, archivedReason: archived ? reason ?? null : null },
  });
  await logActivity({
    type: "status_change",
    summary: archived ? `أُرشف العميل المحتمل${reason ? ` — ${reason}` : ""}` : "أُعيد العميل المحتمل للنشاط",
    companyId: id,
  });
  return c;
}

export async function getCompaniesWithMissingData(take = 25, opts: { includeTest?: boolean } = {}) {
  // Lowest completeness first — the enrichment work queue for Claude.
  return prisma.company.findMany({
    where: { dataCompleteness: { lt: 100 }, ...(opts.includeTest ? {} : NOT_TEST_COMPANY) } as any,
    orderBy: { dataCompleteness: "asc" },
    take: Math.min(take, 100),
  });
}

// ---- Contacts ----

export type ContactInput = Partial<{
  name: string;
  title: string;
  department: string;
  email: string;
  phone: string;
  mobile: string;
  whatsapp: string;
  profileUrl: string;
  source: string;
  emailEligibility: string;
  whatsappEligibility: string;
  phoneEligibility: string;
  smsEligibility: string;
  notes: string;
}> & { companyId: string; id?: string };

export async function upsertContact(input: ContactInput) {
  if (input.id) {
    return prisma.contact.update({
      where: { id: input.id },
      data: cleanContact(input),
    });
  }
  // Dedup by (companyId + email) when email present.
  if (input.email) {
    const existing = await prisma.contact.findFirst({
      where: { companyId: input.companyId, email: input.email },
    });
    if (existing) {
      return prisma.contact.update({ where: { id: existing.id }, data: cleanContact(input) });
    }
  }
  if (!input.name) throw new Error("name is required to create a contact");
  return prisma.contact.create({
    data: { companyId: input.companyId, name: input.name, ...cleanContact(input) },
  });
}

function cleanContact(input: ContactInput) {
  const d: Record<string, unknown> = {};
  const fields = [
    "name",
    "title",
    "department",
    "email",
    "phone",
    "mobile",
    "whatsapp",
    "profileUrl",
    "source",
    "notes",
    "emailEligibility",
    "whatsappEligibility",
    "phoneEligibility",
    "smsEligibility",
  ];
  for (const f of fields) {
    const v = (input as any)[f];
    if (v !== undefined && v !== null && String(v).trim() !== "") d[f] = v;
  }
  return d;
}

export async function getCompanyContacts(companyId: string) {
  return prisma.contact.findMany({ where: { companyId }, orderBy: { createdAt: "desc" } });
}

/**
 * Taxonomy backfill (owner 2026-12-31): canonicalize existing
 * sector/city variants in place, raw preserved in sectorRaw/cityRaw.
 * Dry-run by default; idempotent — a second run changes nothing.
 * Returns the mapping report (raw -> canonical with counts) and the
 * «أخرى» review list.
 */
export async function runTaxonomyBackfill(opts: { dryRun?: boolean } = {}) {
  const rows = await prisma.company.findMany({
    select: { id: true, sector: true, sectorRaw: true, city: true, cityRaw: true, activity: true },
  });
  const plan = planTaxonomyBackfill(rows);
  if (!opts.dryRun) {
    for (const u of plan.updates) {
      await prisma.company.update({ where: { id: u.id }, data: u.data });
    }
    await logActivity({
      type: "update",
      summary: `توحيد القطاعات والمدن: ${plan.changed} عميل محتمل حُدّث، الخام محفوظ`,
    }).catch(() => null);
  }
  const { updates: _updates, ...report } = plan;
  return { dryRun: !!opts.dryRun, total: rows.length, ...report };
}

/** «أخرى» review list: unknown raw sectors/cities awaiting mapping. */
export async function getTaxonomyReviewList(take = 100) {
  const rows = await prisma.company.findMany({
    where: { OR: [{ sector: OTHER }, { city: OTHER }] },
    select: { id: true, nameAr: true, nameEn: true, sector: true, sectorRaw: true, city: true, cityRaw: true },
    take: Math.min(take, 500),
    orderBy: { updatedAt: "desc" },
  });
  const plan = planTaxonomyBackfill(rows.map((r) => ({ ...r, activity: null })));
  return { count: rows.length, review: plan.review, companies: rows };
}
