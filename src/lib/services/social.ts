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

export async function listSocialPosts(opts?: { status?: SocialStatus; platform?: string; take?: number; skip?: number }) {
  const now = new Date();
  const statusWhere: any =
    opts?.status === "scheduled"
      ? { OR: [{ status: "scheduled" }, { status: "ready", scheduledAt: { gt: now } }] }
      : opts?.status === "ready"
        ? { status: "ready", OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }] }
        : opts?.status
          ? { status: opts.status }
          : {};
  const where = {
    ...statusWhere,
    ...(opts?.platform ? { platform: opts.platform } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.socialPost.findMany({
      where, orderBy: { updatedAt: "desc" },
      take: Math.min(opts?.take ?? 50, 100), skip: opts?.skip ?? 0,
    }),
    prisma.socialPost.count({ where }),
  ]);
  return Object.assign(items, { total });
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
      // Moving back to draft/ready clears any schedule + failure so the post
      // can never auto-publish from a stale schedule (double-publish guard).
      ...(status === "draft" || status === "ready" ? { scheduledAt: null, failureReason: null } : {}),
    },
  });
}

/** Cancel a future schedule: back to ready, no auto-publish. */
export async function cancelSocialSchedule(id: string) {
  return prisma.socialPost.update({
    where: { id },
    data: { status: "ready", scheduledAt: null, publishConfig: {} },
  });
}

export async function markSocialFailed(id: string, reason: string) {
  return prisma.socialPost.update({
    where: { id },
    data: { status: "failed", failureReason: reason.slice(0, 500), scheduledAt: null },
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
    data: { status: "published", publishedAt: new Date(), failureReason: null, scheduledAt: null, ...(externalUrl ? { externalUrl } : {}) },
  });
}

/** Schedule a post to auto-publish at a future time (captures publish options). */
export async function scheduleSocialPublish(id: string, scheduledAt: Date, config: Record<string, unknown>) {
  // Wave 6: a future-scheduled post is "scheduled", never "ready" — ready
  // offers publish-now, which is the double-publish path.
  return prisma.socialPost.update({
    where: { id },
    data: { status: "scheduled", scheduledAt, publishConfig: config as any, failureReason: null },
  });
}

/** Posts due for auto-publish now (ready + scheduledAt in the past). */
export async function getDueScheduledPosts() {
  return prisma.socialPost.findMany({
    // scheduled (new) + legacy ready-with-due-time rows; externalId null so a
    // post already submitted to TikTok is never submitted twice.
    where: {
      externalId: null,
      scheduledAt: { not: null, lte: new Date() },
      OR: [{ status: "scheduled" }, { status: "ready" }],
    },
    orderBy: { scheduledAt: "asc" },
    take: 20,
  });
}

export async function getSocialCounts() {
  const now = new Date();
  const [draft, readyNow, scheduledFuture, processing, published, failed] = await Promise.all([
    prisma.socialPost.count({ where: { status: "draft" } }),
    prisma.socialPost.count({ where: { status: "ready", OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }] } }),
    prisma.socialPost.count({ where: { scheduledAt: { gt: now }, status: { in: ["scheduled", "ready"] } } }),
    prisma.socialPost.count({ where: { status: "scheduled", externalId: { not: null } } }),
    prisma.socialPost.count({ where: { status: "published" } }),
    prisma.socialPost.count({ where: { status: "failed" } }),
  ]);
  const scheduled = scheduledFuture + processing;
  return { draft, ready: readyNow, scheduled, published, failed, total: draft + readyNow + scheduled + published + failed };
}
