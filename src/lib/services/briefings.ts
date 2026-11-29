import { prisma } from "@/lib/prisma";
import type { OperationSource } from "@prisma/client";

export async function publishBriefing(input: {
  title: string;
  content: string;
  highlights?: unknown[];
  period?: string;
  createdBy?: OperationSource;
}) {
  return prisma.briefing.create({
    data: {
      title: input.title,
      content: input.content,
      highlights: (input.highlights ?? []) as any,
      period: input.period,
      createdBy: input.createdBy ?? "mcp",
    },
  });
}

export async function getLatestBriefing() {
  return prisma.briefing.findFirst({ orderBy: { createdAt: "desc" } });
}

export async function listBriefings(take = 20) {
  return prisma.briefing.findMany({ orderBy: { createdAt: "desc" }, take });
}
