import { prisma } from "@/lib/prisma";
import { logActivity } from "./activity";

export type SocialMedia = { type: "image" | "video"; url: string; caption?: string };
export type SocialStatus = "draft" | "ready" | "scheduled" | "published" | "failed";

export type SocialPostInput = {
  id?: string;
  platform?: string;
  kind?: "slideshow" | "video" | "image";
  status?: SocialStatus;
  title?: string | null;
  caption?: string;
  hashtags?: string[];
  media?: SocialMedia[];
  scheduledAt?: string | Date | null;
  companyId?: string | null;
  opportunityId?: string | null;
  campaignId?: string | null;
  createdBy?: string;
};

/** Normalize hashtags: accept "#x y" or ["#x"] → ["#x", "#y"]. */
export function normalizeHashtags(input: unknown): string[] {
  const raw = Array.isArray(input) ? input : String(input ?? "").split(/[\s,]+/);
  return raw
    .map((t) => String(t).trim())
    .filter(Boolean)
    .map((t) => (t.startsWith("#") ? t : `#${t}`))
    .slice(0, 30);
}

export async function upsertSocialPost(input: SocialPostInput) {
  const data: any = {};
  if (input.platform) data.platform = input.platform;
  if (input.kind) data.kind = input.kind;
  if (input.status) data.status = input.status;
  if (input.title !== undefined) data.title = input.title;
  if (input.caption !== undefined) data.caption = input.caption;
  if (input.hashtags !== undefined) data.hashtags = normalizeHashtags(input.hashtags);
  if (input.media !== undefined) data.media = input.media;
  if (input.scheduledAt !== undefined) data.scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
  if (input.companyId !== undefined) data.companyId = input.companyId;
  if (input.opportunityId !== undefined) data.opportunityId = input.opportunityId;
  if (input.campaignId !== undefined) data.campaignId = input.campaignId;
  if (input.createdBy) data.createdBy = input.createdBy;

  let post;
  if (input.id) {
    post = await prisma.socialPost.update({ where: { id: input.id }, data });
  } else {
    post = await prisma.socialPost.create({
      data: { ...data, caption: input.caption ?? "", hashtags: normalizeHashtags(input.hashtags), media: input.media ?? [] },
    });
  }
  if (input.companyId) {
    await logActivity({
      type: "note",
      summary: `${input.id ? "تحديث" : "إنشاء"} منشور ${post.platform}: ${post.title || post.caption.slice(0, 40)}`,
      companyId: input.companyId,
      source: (input.createdBy as any) ?? "ui",
    }).catch(() => {});
  }
  return post;
}

export async function listSocialPosts(opts?: { status?: SocialStatus; platform?: string; take?: number }) {
  return prisma.socialPost.findMany({
    where: {
      ...(opts?.status ? { status: opts.status } : {}),
      ...(opts?.platform ? { platform: opts.platform } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: Math.min(opts?.take ?? 50, 100),
  });
}

export async function getSocialPost(id: string) {
  return prisma.socialPost.findUnique({ where: { id } });
}

export async function findSocialByExternalId(externalId: string) {
  return prisma.socialPost.findFirst({ where: { externalId } });
}

export async function setSocialStatus(id: string, status: SocialStatus) {
  return prisma.socialPost.update({
    where: { id },
    data: {
      status,
      ...(status === "published" ? { publishedAt: new Date() } : {}),
    },
  });
}

export async function deleteSocialPost(id: string) {
  return prisma.socialPost.delete({ where: { id } });
}

/** Record that a post was submitted to TikTok (publish_id), pending processing. */
export async function recordTiktokPublish(id: string, publishId: string) {
  return prisma.socialPost.update({ where: { id }, data: { status: "scheduled", externalId: publishId } });
}

/** Mark a post as live on the platform. */
export async function markSocialPublished(id: string, externalUrl?: string | null) {
  return prisma.socialPost.update({
    where: { id },
    data: { status: "published", publishedAt: new Date(), ...(externalUrl ? { externalUrl } : {}) },
  });
}

/** Schedule a post to auto-publish at a future time (captures publish options). */
export async function scheduleSocialPublish(id: string, scheduledAt: Date, config: Record<string, unknown>) {
  return prisma.socialPost.update({
    where: { id },
    data: { status: "ready", scheduledAt, publishConfig: config as any },
  });
}

/** Posts due for auto-publish now (ready + scheduledAt in the past). */
export async function getDueScheduledPosts() {
  return prisma.socialPost.findMany({
    where: { status: "ready", scheduledAt: { not: null, lte: new Date() } },
    orderBy: { scheduledAt: "asc" },
    take: 20,
  });
}

export async function getSocialCounts() {
  const rows = await prisma.socialPost.groupBy({ by: ["status"], _count: { _all: true } });
  const by = (s: string) => rows.find((r) => r.status === s)?._count._all ?? 0;
  return { draft: by("draft"), ready: by("ready"), scheduled: by("scheduled"), published: by("published"), total: rows.reduce((a, r) => a + r._count._all, 0) };
}
