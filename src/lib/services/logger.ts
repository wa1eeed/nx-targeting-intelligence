import { prisma } from "@/lib/prisma";
import type { OperationSource, OperationStatus } from "@prisma/client";

export async function logOperation(input: {
  tool: string;
  source?: OperationSource;
  status?: OperationStatus;
  summary: string;
  detail?: unknown;
  taskId?: string | null;
}) {
  try {
    await prisma.operationLog.create({
      data: {
        tool: input.tool,
        source: input.source ?? "mcp",
        status: input.status ?? "ok",
        summary: input.summary.slice(0, 500),
        detail: (input.detail ?? undefined) as any,
        taskId: input.taskId ?? undefined,
      },
    });
  } catch (e) {
    // Logging must never break a business operation.
    console.error("[logOperation] failed:", e);
  }
}
