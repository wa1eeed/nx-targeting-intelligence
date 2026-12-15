import { prisma } from "@/lib/prisma";
import { logOperation } from "./logger";
import { defaultLandingHtml } from "@/lib/landing-template";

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

export async function listLandingPages() {
  return prisma.landingPage.findMany({
    orderBy: { updatedAt: "desc" },
    include: { campaign: { select: { id: true, name: true } } },
  });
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
}, source: "ui" | "mcp" = "ui") {
  const data: any = {};
  if (patch.title !== undefined) data.title = patch.title;
  if (patch.slug !== undefined) data.slug = await uniqueSlug(patch.slug, id);
  if (patch.html !== undefined) data.html = patch.html;
  if (patch.seoTitle !== undefined) data.seoTitle = patch.seoTitle;
  if (patch.seoDescription !== undefined) data.seoDescription = patch.seoDescription;
  if (patch.campaignId !== undefined) data.campaignId = patch.campaignId;
  if (patch.guideVersion !== undefined) data.guideVersion = patch.guideVersion;
  const page = await prisma.landingPage.update({ where: { id }, data });
  await logOperation({ tool: `${source}.update_landing_page`, source, summary: `تعديل صفحة هبوط «${page.title}»`, detail: { id: page.id } });
  return page;
}

export async function setLandingStatus(id: string, status: "draft" | "published", source: "ui" | "mcp" = "ui") {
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
