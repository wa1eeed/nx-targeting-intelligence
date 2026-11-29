import { prisma } from "@/lib/prisma";

export async function getSettings() {
  const existing = await prisma.setting.findUnique({ where: { id: "singleton" } });
  if (existing) return existing;
  return prisma.setting.create({ data: { id: "singleton" } });
}

export async function updateSettings(data: Record<string, unknown>) {
  const allowed = [
    "companyProfile",
    "offerings",
    "products",
    "pricing",
    "idealCustomers",
    "claudeGeneralInstructions",
    "researchPolicy",
    "marketingPolicy",
    "followupPolicy",
    "learnings",
    "operationLimits",
    "mcpSettings",
    "resendSettings",
  ];
  const patch: Record<string, unknown> = {};
  for (const k of allowed) if (k in data) patch[k] = data[k];

  return prisma.setting.upsert({
    where: { id: "singleton" },
    update: patch,
    create: { id: "singleton", ...patch },
  });
}

export async function getOperationLimits() {
  const s = await getSettings();
  const limits = (s.operationLimits as Record<string, unknown>) || {};
  return {
    maxCompaniesPerRun: Number(limits.maxCompaniesPerRun ?? 15),
    maxEmailsPerDay: Number(limits.maxEmailsPerDay ?? 20),
    researchDepth: String(limits.researchDepth ?? "standard"),
  };
}

export async function appendLearning(note: string, context?: string) {
  const s = await getSettings();
  const learnings = Array.isArray(s.learnings) ? (s.learnings as unknown[]) : [];
  learnings.unshift({ note, context: context ?? null, at: new Date().toISOString() });
  return prisma.setting.update({
    where: { id: "singleton" },
    data: { learnings: learnings.slice(0, 200) as any },
  });
}
