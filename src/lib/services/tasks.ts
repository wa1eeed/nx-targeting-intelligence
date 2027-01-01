import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import type { OperationSource, Prisma, TaskType } from "@prisma/client";
import { assertCampaignNotStopped, isCampaignStopped } from "./campaign-gates";

const CLAIM_TTL_MS = 15 * 60 * 1000; // 15 min lease

export async function createTask(input: {
  instructions: string;
  type?: TaskType;
  priority?: string;
  campaignId?: string | null;
  opportunityId?: string | null;
  createdBy?: OperationSource;
}) {
  // Stop gate: no research/follow-up work queued for a stopped campaign
  // (system journey tasks included — the engine skips stopped campaigns).
  if (input.campaignId) {
    const campaign = await prisma.campaign.findUnique({ where: { id: input.campaignId }, select: { status: true } });
    assertCampaignNotStopped(campaign?.status);
  }
  return prisma.task.create({
    data: {
      instructions: input.instructions,
      type: input.type ?? "Research",
      priority: (input.priority as any) ?? "Medium",
      campaignId: input.campaignId ?? undefined,
      opportunityId: input.opportunityId ?? undefined,
      createdBy: input.createdBy ?? "ui",
    },
  });
}

export type TaskSort = "priority" | "oldest" | "newest" | "due";
export async function listTasks(opts: { status?: string; statuses?: string[]; take?: number; skip?: number; sort?: TaskSort; includeArchived?: boolean } = {}) {
  const where: Prisma.TaskWhereInput = {};
  if (opts.statuses?.length) where.status = { in: opts.statuses as any };
  else if (opts.status) where.status = opts.status as any;
  if (!opts.includeArchived) where.archivedAt = null;
  const take = Math.min(opts.take ?? 50, 100);
  // Server-side sort across the whole lane (not just the fetched page):
  // priority = Urgent first then earliest due then oldest; due = earliest
  // dueAt first (nulls last) then priority; oldest/newest by creation.
  const orderBy: Prisma.TaskOrderByWithRelationInput[] =
    opts.sort === "oldest" ? [{ createdAt: "asc" }]
    : opts.sort === "newest" ? [{ createdAt: "desc" }]
    : opts.sort === "due" ? [{ dueAt: { sort: "asc", nulls: "last" } }, { priority: "desc" }, { createdAt: "asc" }]
    : opts.statuses?.includes("Failed") || opts.statuses?.includes("Completed")
      ? [{ completedAt: "desc" }, { createdAt: "desc" }]
      : [{ priority: "desc" }, { dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }];
  const [items, total] = await Promise.all([
    prisma.task.findMany({
      where,
      orderBy,
      take,
      skip: opts.skip ?? 0,
      include: { campaign: true, opportunity: { include: { company: true } } },
    }),
    prisma.task.count({ where }),
  ]);
  return Object.assign(items, { total, take });
}

/** Wave 4 recovery: a Failed (or Cancelled) task goes back to Pending with
 *  its error cleared — retry without recreating the task by hand. */
export async function retryTask(taskId: string) {
  const res = await prisma.task.updateMany({
    where: { id: taskId, status: { in: ["Failed", "Cancelled"] } },
    data: { status: "Pending", error: null, completedAt: null, claimToken: null, claimedAt: null, claimExpiresAt: null, startedAt: null },
  });
  return { ok: res.count > 0 };
}

/** Recover ONE stuck Running task (claim lease expired) back to Pending. */
export async function recoverStuckTask(taskId: string) {
  const res = await prisma.task.updateMany({
    where: { id: taskId, status: "Running", claimExpiresAt: { lt: new Date() } },
    data: { status: "Pending", claimToken: null, claimedAt: null, claimExpiresAt: null, startedAt: null },
  });
  return { ok: res.count > 0 };
}

export async function getTask(id: string) {
  return prisma.task.findUnique({
    where: { id },
    include: {
      campaign: true,
      opportunity: { include: { company: true } },
      logs: { orderBy: { createdAt: "desc" }, take: 100 },
    },
  });
}

export async function getPendingTasks(take = 10) {
  // Recover tasks stuck in Running whose claim lease has expired.
  await prisma.task.updateMany({
    where: { status: "Running", claimExpiresAt: { lt: new Date() } },
    data: { status: "Pending", claimToken: null, claimedAt: null, claimExpiresAt: null },
  });
  // Stop gate: pending research/follow-up tasks of a stopped campaign are
  // not offered for execution — search stops with the campaign and resumes
  // with it. Tasks with no campaign are unaffected.
  return prisma.task.findMany({
    where: { status: "Pending", OR: [{ campaignId: null }, { campaign: { status: { notIn: ["Paused", "Archived"] } } }] },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    take: Math.min(take, 50),
    include: { campaign: true },
  });
}

/**
 * Atomically claim a task. Uses a conditional updateMany so two concurrent
 * callers cannot both win the same task (prevents duplicate execution).
 */
export async function claimTask(taskId: string) {
  // Stop gate: a task belonging to a stopped campaign cannot be claimed —
  // research/drafting work stops with the campaign, even if the task was
  // queued before the pause. It becomes claimable again on resume.
  const existing = await prisma.task.findUnique({ where: { id: taskId }, include: { campaign: { select: { status: true } } } });
  if (existing?.campaign && isCampaignStopped(existing.campaign.status)) {
    return { ok: false as const, reason: "campaign_stopped" };
  }
  // First expire stale leases.
  await prisma.task.updateMany({
    where: { id: taskId, status: "Running", claimExpiresAt: { lt: new Date() } },
    data: { status: "Pending", claimToken: null },
  });

  const token = randomUUID();
  const now = new Date();
  const res = await prisma.task.updateMany({
    where: { id: taskId, status: "Pending" },
    data: {
      status: "Running",
      claimToken: token,
      claimedAt: now,
      claimExpiresAt: new Date(now.getTime() + CLAIM_TTL_MS),
      startedAt: now,
    },
  });
  if (res.count === 0) {
    return { ok: false as const, reason: "already_claimed_or_not_pending" };
  }
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  return { ok: true as const, claimToken: token, task };
}

export async function completeTask(taskId: string, claimToken: string, result?: unknown) {
  const res = await prisma.task.updateMany({
    where: { id: taskId, claimToken, status: "Running" },
    data: {
      status: "Completed",
      result: (result ?? undefined) as any,
      completedAt: new Date(),
      claimToken: null,
      claimExpiresAt: null,
    },
  });
  if (res.count === 0) return { ok: false as const, reason: "invalid_claim_or_not_running" };
  return { ok: true as const };
}

export async function failTask(taskId: string, claimToken: string, error: string) {
  const res = await prisma.task.updateMany({
    where: { id: taskId, claimToken, status: "Running" },
    data: {
      status: "Failed",
      error: error.slice(0, 2000),
      completedAt: new Date(),
      claimToken: null,
      claimExpiresAt: null,
    },
  });
  if (res.count === 0) return { ok: false as const, reason: "invalid_claim_or_not_running" };
  return { ok: true as const };
}

export async function cancelTask(taskId: string) {
  return prisma.task.update({
    where: { id: taskId },
    data: { status: "Cancelled", claimToken: null, claimExpiresAt: null },
  });
}

/** Edit a task's instructions/type/priority. Only while it is not actively
 *  claimed (Running) — editing claimed work would race with Claude. */
export async function updateTask(
  taskId: string,
  input: { instructions?: string; type?: TaskType; priority?: string },
) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw new Error("task not found");
  if (task.status === "Running") throw new Error("task is running — cannot edit");
  const data: Record<string, unknown> = {};
  if (input.instructions) data.instructions = input.instructions;
  if (input.type) data.type = input.type;
  if (input.priority) data.priority = input.priority;
  return prisma.task.update({ where: { id: taskId }, data });
}

export async function deleteTask(taskId: string) {
  return prisma.task.delete({ where: { id: taskId } });
}

/** Archive a task (reversible): hidden from lanes/counters, never deleted. */
export async function archiveTask(taskId: string) {
  const res = await prisma.task.updateMany({ where: { id: taskId, archivedAt: null }, data: { archivedAt: new Date() } });
  return { ok: res.count > 0 };
}
export async function restoreTask(taskId: string) {
  const res = await prisma.task.updateMany({ where: { id: taskId, archivedAt: { not: null } }, data: { archivedAt: null } });
  return { ok: res.count > 0 };
}
