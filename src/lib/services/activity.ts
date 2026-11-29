import { prisma } from "@/lib/prisma";
import type { OperationSource } from "@prisma/client";

export async function logActivity(input: {
  type: string;
  summary: string;
  opportunityId?: string | null;
  companyId?: string | null;
  meta?: unknown;
  source?: OperationSource;
}) {
  try {
    await prisma.activity.create({
      data: {
        type: input.type,
        summary: input.summary.slice(0, 500),
        opportunityId: input.opportunityId ?? undefined,
        companyId: input.companyId ?? undefined,
        meta: (input.meta ?? undefined) as any,
        source: input.source ?? "ui",
      },
    });
  } catch (e) {
    console.error("[logActivity] failed:", e);
  }
}

export async function getOpportunityTimeline(opportunityId: string) {
  return prisma.activity.findMany({
    where: { opportunityId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
