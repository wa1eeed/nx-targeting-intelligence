import { prisma } from "@/lib/prisma";
import { logOperation } from "./logger";
import { defaultLandingHtml } from "@/lib/landing-template";
import { landingPublishGate, validateLead, type LeadInput } from "@/lib/landing-gate";
import { renderSectionsHtml, type LandingSections } from "@/lib/landing-sections";

export function slugify(input: string): string {
  // URL-safe ASCII only: non-Latin titles (e.g. Arabic) fall back to a short random
  // slug, so a published page's URL always resolves without encoding/normalisation
  // issues. A meaningful English slug can be passed explicitly on create.
  const base = (input || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || `page-${Math.random().toString(36).slice(2, 7)}`;
}

async function uniqueSlug(desired: string, exceptId?: string): Promise<string> {
  let slug = slugify(desired);
  for (let i = 0; i < 50; i++) {
    const hit = await prisma.landingPage.findUnique({ where: { slug } });
    if (!hit || hit.id === exceptId) return slug;
    slug = `${slugify(desired)}-${i + 2}`;
  }
  return `${slugify(desired)}-${Date.now().toString(36)}`;
}

export async function listLandingPages(opts?: { q?: string; status?: string }) {
  const q = (opts?.q ?? "").trim();
  return prisma.landingPage.findMany({
    where: {
      ...(opts?.status && opts.status !== "all" ? { status: opts.status } : {}),
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { slug: { contains: q, mode: "insensitive" as const } }] } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: { campaign: { select: { id: true, name: true } }, _count: { select: { leads: true } } },
  });
}

export async function listLandingLeads(landingPageId: string, take = 20, skip = 0) {
  const [items, total] = await Promise.all([
    prisma.landingLead.findMany({ where: { landingPageId }, orderBy: { createdAt: "desc" }, take, skip }),
    prisma.landingLead.count({ where: { landingPageId } }),
  ]);
  return Object.assign(items, { total });
}

export function getLandingPage(id: string) {
  return prisma.landingPage.findUnique({ where: { id }, include: { campaign: { select: { id: true, name: true } } } });
}

/** Landing pages attached to a campaign. */
export function listLandingByCampaign(campaignId: string) {
  return prisma.landingPage.findMany({ where: { campaignId }, orderBy: { updatedAt: "desc" } });
}

/** Landing pages not yet attached to any campaign (candidates to link). */
export function listLinkableLandingPages() {
  return prisma.landingPage.findMany({ where: { campaignId: null }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, slug: true, status: true } });
}

export function getPublishedBySlug(slug: string) {
  return prisma.landingPage.findFirst({ where: { slug, status: "published" } });
}

export function getLandingPageBySlug(slug: string) {
  return prisma.landingPage.findUnique({ where: { slug }, include: { campaign: { select: { id: true, name: true } } } });
}

export async function createLandingPage(input: {
  slug?: string;
  title: string;
  html?: string;
  seoTitle?: string;
  seoDescription?: string;
  campaignId?: string;
  guideVersion?: number;
  ogImage?: string;
}, source: "ui" | "mcp" = "ui") {
  const slug = await uniqueSlug(input.slug || input.title);
  const page = await prisma.landingPage.create({
    data: {
      slug,
      title: input.title,
      // Start from a branded, responsive skeleton when no HTML was supplied, so a new
      // draft is immediately previewable (UI "create draft"); Claude passes its own HTML.
      html: input.html && input.html.trim() ? input.html : defaultLandingHtml(input.title),
      seoTitle: input.seoTitle ?? null,
      seoDescription: input.seoDescription ?? null,
      campaignId: input.campaignId ?? null,
      guideVersion: input.guideVersion ?? null,
      ogImage: input.ogImage ?? null,
      status: "draft",
    },
  });
  await logOperation({ tool: `${source}.create_landing_page`, source, summary: `إنشاء صفحة هبوط «${page.title}» (${page.slug})`, detail: { id: page.id } });
  return page;
}

export async function updateLandingPage(id: string, patch: {
  title?: string;
  slug?: string;
  html?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  campaignId?: string | null;
  guideVersion?: number;
  ogImage?: string | null;
}, source: "ui" | "mcp" = "ui") {
  const data: any = {};
  if (patch.title !== undefined) data.title = patch.title;
  if (patch.slug !== undefined) data.slug = await uniqueSlug(patch.slug, id);
  if (patch.html !== undefined) data.html = patch.html;
  if (patch.seoTitle !== undefined) data.seoTitle = patch.seoTitle;
  if (patch.seoDescription !== undefined) data.seoDescription = patch.seoDescription;
  if (patch.campaignId !== undefined) data.campaignId = patch.campaignId;
  if (patch.guideVersion !== undefined) data.guideVersion = patch.guideVersion;
  if (patch.ogImage !== undefined) data.ogImage = patch.ogImage;
  const page = await prisma.landingPage.update({ where: { id }, data });
  await logOperation({ tool: `${source}.update_landing_page`, source, summary: `تعديل صفحة هبوط «${page.title}»`, detail: { id: page.id } });
  return page;
}

export async function setLandingStatus(id: string, status: "draft" | "published", source: "ui" | "mcp" = "ui") {
  if (status === "published") {
    // Publish gate (Wave 6): template/placeholder content never goes public,
    // whoever asks (UI or MCP).
    const existing = await prisma.landingPage.findUnique({ where: { id }, select: { title: true, html: true } });
    const gate = landingPublishGate(existing ?? {});
    if (!gate.ok) throw new Error(`لا يمكن النشر: ${gate.blockers.join(" ")}`);
  }
  const page = await prisma.landingPage.update({
    where: { id },
    data: { status, publishedAt: status === "published" ? new Date() : null },
  });
  await logOperation({
    tool: `${source}.${status === "published" ? "publish" : "unpublish"}_landing_page`,
    source,
    summary: `${status === "published" ? "نشر" : "إلغاء نشر"} صفحة هبوط «${page.title}» (${page.slug})`,
    detail: { id: page.id },
  });
  return page;
}

export async function deleteLandingPage(id: string) {
  const page = await prisma.landingPage.delete({ where: { id } });
  await logOperation({ tool: "ui.delete_landing_page", source: "ui", summary: `حذف صفحة هبوط «${page.title}»`, detail: { id: page.id } });
  return page;
}

/** Fire-and-forget view counter for the public render. */
export async function incrementLandingViews(slug: string) {
  try {
    await prisma.landingPage.updateMany({ where: { slug, status: "published" }, data: { views: { increment: 1 } } });
  } catch {
    /* ignore counter errors */
  }
}

/** Duplicate a page as a fresh draft (new slug, zero views/leads). */
export async function duplicateLandingPage(id: string) {
  const src = await prisma.landingPage.findUnique({ where: { id } });
  if (!src) throw new Error("الصفحة غير موجودة");
  const page = await prisma.landingPage.create({
    data: {
      slug: await uniqueSlug(`${src.slug}-copy`),
      title: `${src.title} (نسخة)`,
      html: src.html,
      seoTitle: src.seoTitle,
      seoDescription: src.seoDescription,
      ogImage: src.ogImage,
      campaignId: src.campaignId,
      guideVersion: src.guideVersion,
      status: "draft",
    },
  });
  await logOperation({ tool: "ui.duplicate_landing_page", source: "ui", summary: `تكرار صفحة هبوط «${src.title}» ← ${page.slug}`, detail: { id: page.id, from: id } });
  return page;
}

/** Public lead capture: validate, dedupe same contact within a day, store,
 *  and notify in-platform (operation log + bell via recent leads). No
 *  outbound email is sent from the public form. */
export async function captureLandingLead(slug: string, input: LeadInput) {
  const v = validateLead(input);
  if (!v.ok) return { ok: false as const, error: v.error };
  const page = await prisma.landingPage.findFirst({ where: { slug, status: "published" }, select: { id: true, title: true } });
  if (!page) return { ok: false as const, error: "الصفحة غير متاحة." };
  const since = new Date(Date.now() - 86400000);
  const dupe = await prisma.landingLead.findFirst({
    where: {
      landingPageId: page.id,
      createdAt: { gte: since },
      OR: [
        ...(v.lead.email ? [{ email: v.lead.email }] : []),
        ...(v.lead.phone ? [{ phone: v.lead.phone }] : []),
      ],
    },
    select: { id: true },
  });
  if (dupe) return { ok: true as const, duplicate: true };
  // Explicit consent + UTM are stored with the lead; a consented email also
  // starts double opt-in as a pending subscriber (never auto-confirmed).
  let subscriberId: string | null = null;
  let confirmToken: string | undefined;
  if (input.consent === true && v.lead.email) {
    const { subscribe } = await import("./subscribers");
    const sub = await subscribe({
      email: v.lead.email, name: v.lead.name, phone: v.lead.phone ?? undefined,
      consent: true, consentSource: `landing:${slug}`, utm: input.utm,
    }).catch(() => null);
    if (sub?.ok) { subscriberId = sub.subscriberId; confirmToken = (sub as any).confirmToken; }
  }
  const lead = await prisma.landingLead.create({
    data: { landingPageId: page.id, ...v.lead, consent: input.consent === true, utm: (input.utm ?? {}) as any, subscriberId },
  });
  // Nurture step 1 (2026-12-29): a consented lead becomes one follow-up task
  // immediately. No outbound email/WhatsApp is auto-sent from the form.
  await prisma.task.create({ data: {
    instructions: `عميل سجّل بنفسه من صفحة «${page.title}»: ${v.lead.name}${v.lead.phone ? ` — ${v.lead.phone}` : ""}${v.lead.email ? ` — ${v.lead.email}` : ""}${v.lead.message ? `\nرسالته: ${v.lead.message}` : ""}\nتواصل معه اليوم واعرض مكالمة عرض قصيرة.`,
    type: "Followup", priority: "High", createdBy: "system",
  } }).catch(() => null);
  await logOperation({
    tool: "public.landing_lead",
    source: "system",
    summary: `عميل محتمل جديد من صفحة «${page.title}»: ${v.lead.name}`,
    detail: { landingPageId: page.id, leadId: lead.id },
  }).catch(() => {});
  return { ok: true as const, duplicate: false, subscriberId, confirmToken };
}

/** Section builder save: sections are source, html is rendered from them. */
export async function saveLandingSections(id: string, sections: LandingSections) {
  const existing = await prisma.landingPage.findUnique({ where: { id }, select: { slug: true } });
  if (!existing) throw new Error("الصفحة غير موجودة");
  const page = await prisma.landingPage.update({
    where: { id },
    data: { sections: sections as any, html: renderSectionsHtml(sections, existing.slug) } as any,
  });
  await logOperation({ tool: "ui.landing_sections", source: "ui", summary: `حفظ أقسام صفحة «${page.title}»`, detail: { id } });
  return page;
}
