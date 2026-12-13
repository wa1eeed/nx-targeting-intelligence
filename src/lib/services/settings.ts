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
    "emailTemplates",
    "emailSignature",
    "operationLimits",
    "mcpSettings",
    "resendSettings",
    "tiktokSettings",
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

export type EmailTemplate = { id: string; name: string; subject: string; body: string; language: string };

export async function getEmailTemplates(): Promise<EmailTemplate[]> {
  const s = await getSettings();
  return Array.isArray(s.emailTemplates) ? (s.emailTemplates as unknown as EmailTemplate[]) : [];
}

/** Resend "from" address: env wins, then a UI-set override stored in settings. */
export async function getResendFrom(): Promise<string> {
  const { env } = await import("@/lib/env");
  if (env.resendFrom) return env.resendFrom;
  const s = await getSettings();
  const rs = (s.resendSettings as Record<string, unknown>) || {};
  return String(rs.from ?? "");
}

/** Reply-To address: replies from recipients go here. Env override, else the
 *  value set from Settings. Empty string means none (provider omits it). */
export async function getResendReplyTo(): Promise<string> {
  const { env } = await import("@/lib/env");
  if (env.resendReplyTo) return env.resendReplyTo;
  const s = await getSettings();
  const rs = (s.resendSettings as Record<string, unknown>) || {};
  return String(rs.replyTo ?? "");
}

/** Inbound reply subdomain (e.g. reply.nx.sa). When set, each outbound email gets a
 *  unique signed Reply-To on it so replies resolve to their exact message. */
export async function getReplyDomain(): Promise<string> {
  const s = await getSettings();
  const rs = (s.resendSettings as Record<string, unknown>) || {};
  return String(rs.replyDomain ?? "").trim().replace(/^@/, "");
}

/** Address the founder also wants every reply forwarded to (so nothing is missed). */
export async function getFounderForwardEmail(): Promise<string> {
  const s = await getSettings();
  const rs = (s.resendSettings as Record<string, unknown>) || {};
  return String(rs.forwardEmail ?? "").trim();
}

export type EmailSignature = {
  enabled: boolean;
  closing: string;
  team: string;
  brand: string;
  contactLabel: string;
  phone: string;
  email: string;
  website: string;
};

/** The platform-managed signature appended to outgoing emails. */
export async function getEmailSignature(): Promise<EmailSignature> {
  const s = await getSettings();
  const sig = (s.emailSignature as Record<string, unknown>) || {};
  const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
  return {
    enabled: sig.enabled !== false,
    closing: str(sig.closing, "مع التحية،"),
    team: str(sig.team),
    brand: str(sig.brand),
    contactLabel: str(sig.contactLabel, "للاستفسار والتواصل"),
    phone: str(sig.phone),
    email: str(sig.email),
    website: str(sig.website),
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
