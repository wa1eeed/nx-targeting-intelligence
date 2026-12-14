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
    "writingGuidelines",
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

export type WritingGuidelines = {
  version: number;
  general: string;
  email: string;
  whatsapp: string;
  call: string;
  updatedAt?: string;
  updatedBy?: string;
};
const CHANNEL_LABEL: Record<string, string> = { email: "البريد", whatsapp: "الواتساب", call: "الاتصال" };

export async function getWritingGuidelinesRaw(): Promise<WritingGuidelines> {
  const s = await getSettings();
  const w = ((s as any).writingGuidelines as Record<string, unknown>) || {};
  return {
    version: Number(w.version || 0),
    general: String(w.general ?? ""),
    email: String(w.email ?? ""),
    whatsapp: String(w.whatsapp ?? ""),
    call: String(w.call ?? ""),
    updatedAt: w.updatedAt as string | undefined,
    updatedBy: w.updatedBy as string | undefined,
  };
}

/** Compose the guidelines Claude reads before drafting: the general layer, then the
 *  channel layer, then the campaign's own instructions. Priority on conflict is
 *  campaign > channel > general (stated in the header). Returns the text + version. */
export async function getWritingGuidelines(opts?: {
  campaignId?: string;
  channel?: "email" | "whatsapp" | "call";
}): Promise<{ text: string; version: number }> {
  const w = await getWritingGuidelinesRaw();
  const parts: string[] = [];
  if (w.general.trim()) parts.push(`## قواعد عامة لكل رسائل NX\n${w.general.trim()}`);
  const ch = opts?.channel;
  if (ch && (w as any)[ch]?.trim()) parts.push(`## قناة ${CHANNEL_LABEL[ch]}\n${(w as any)[ch].trim()}`);
  if (opts?.campaignId) {
    const { prisma } = await import("@/lib/prisma");
    const c = await prisma.campaign.findUnique({
      where: { id: opts.campaignId },
      select: { name: true, extraInstructions: true, product: true, targetDescription: true, needSignals: true, exclusionCriteria: true },
    });
    if (c) {
      const bits = [
        c.product && `المنتج/العرض: ${c.product}`,
        c.targetDescription && `الشريحة: ${c.targetDescription}`,
        c.needSignals && `إشارات الحاجة: ${c.needSignals}`,
        c.exclusionCriteria && `ممنوعات: ${c.exclusionCriteria}`,
        c.extraInstructions,
      ]
        .filter(Boolean)
        .join("\n");
      if (bits.trim()) parts.push(`## الحملة: ${c.name}\n${bits.trim()}`);
    }
  }
  const header = "# تعليمات صياغة NX (الأولوية عند التعارض: الحملة ثم القناة ثم العامة)";
  const text = parts.length ? `${header}\n\n${parts.join("\n\n")}` : "";
  return { text, version: w.version };
}

export async function saveWritingGuidelines(input: Partial<WritingGuidelines>, by?: string): Promise<WritingGuidelines> {
  const cur = await getWritingGuidelinesRaw();
  const next: WritingGuidelines = {
    ...cur,
    ...input,
    version: (cur.version || 0) + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: by,
  };
  await updateSettings({ writingGuidelines: next as any });
  return next;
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
