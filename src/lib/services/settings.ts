import { parseActivityImageRegistry, approveActivityImage, removeActivityImage, type ApprovedActivityImage } from "@/lib/activity-images";
import { prisma } from "@/lib/prisma";
import { parseMcpPermissions, type McpPermissions } from "@/lib/mcp-permissions";
import {
  parseSchedulingConfig,
  schedulingConfigToLimits,
  resolveEffectiveScheduling,
  type SchedulingConfig,
  type EffectiveScheduling,
} from "./scheduling";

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
    "landingGuidelines",
  ];
  const patch: Record<string, unknown> = {};
  const current: any = await getSettings().catch(() => ({}));
  const MERGE_JSON = ["companyProfile", "operationLimits", "mcpSettings", "resendSettings"];
  for (const k of allowed) if (k in data) {
    // Partial JSON updates merge, never wipe sibling keys (a partial
    // operationLimits must not silently revert scheduling to defaults).
    patch[k] = MERGE_JSON.includes(k) && data[k] && typeof data[k] === "object" && !Array.isArray(data[k])
      ? { ...(current?.[k] ?? {}), ...(data[k] as object) }
      : data[k];
  }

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
    maxEmailsPerDay: parseSchedulingConfig(limits).globalDailyLimit,
    researchDepth: String(limits.researchDepth ?? "standard"),
  };
}

/** Global scheduling defaults (Wave 2) — parsed from operationLimits JSON. */
export async function getSchedulingConfig(): Promise<SchedulingConfig> {
  const s = await getSettings();
  return parseSchedulingConfig(s.operationLimits);
}

/** Effective scheduling for a campaign: global defaults + its overrides. */
export async function getEffectiveScheduling(
  campaign?: { schedulingOverrides?: unknown } | null,
): Promise<EffectiveScheduling> {
  const global = await getSchedulingConfig();
  return resolveEffectiveScheduling(global, campaign?.schedulingOverrides);
}

/** Persist global scheduling defaults. When auto-dispatch of approved
 *  messages is on, stamp autoSendApprovedSince the first time (and whenever
 *  it is re-enabled after being off) so only messages approved from that
 *  moment are auto-dispatched — never a pre-existing backlog. */
export async function saveSchedulingConfig(next: SchedulingConfig): Promise<SchedulingConfig> {
  const s = await getSettings();
  const prevLimits = (s.operationLimits as Record<string, unknown>) || {};
  const prev = parseSchedulingConfig(prevLimits);
  const cfg = { ...next };
  if (cfg.autoSendApproved && (!prev.autoSendApproved || !prev.autoSendApprovedSince)) {
    cfg.autoSendApprovedSince = new Date().toISOString();
  }
  if (!cfg.autoSendApproved) cfg.autoSendApprovedSince = prev.autoSendApprovedSince;
  await updateSettings({ operationLimits: schedulingConfigToLimits(cfg, prevLimits) });
  return cfg;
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
}): Promise<{ text: string; version: number; campaignHash: string | null }> {
  // Compile from the structured Message Guide (dynamic import breaks the cycle).
  const { getMessageGuide, compileGuide } = await import("./message-guide");
  const guide = await getMessageGuide();
  const parts: string[] = [compileGuide(guide, opts?.channel)];
  let campaignHash: string | null = null;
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
      if (bits.trim()) parts.push(`## تعليمات الحملة: ${c.name} (لها الأولوية عند التعارض)\n${bits.trim()}`);
      // Fingerprint of everything campaign-specific the agent just read;
      // the read gate compares it, so editing campaign instructions
      // invalidates a stale receipt for that campaign only.
      let h = 5381; const src = `${c.name}\n${bits}`;
      for (let i = 0; i < src.length; i++) h = ((h << 5) + h + src.charCodeAt(i)) >>> 0;
      campaignHash = h.toString(36);
    }
  }
  const text = parts.filter((p) => p.trim()).join("\n\n");
  return { text, version: guide.version, campaignHash };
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

/** Wave 5 owner-toggled MCP permissions (default: all guarded changes off). */
export async function getMcpPermissions(): Promise<McpPermissions> {
  const s = await getSettings();
  return parseMcpPermissions(s.mcpSettings);
}

export async function saveMcpPermissions(perms: McpPermissions, by?: string | null) {
  const s = await getSettings();
  const cur = (s.mcpSettings as Record<string, unknown>) || {};
  await updateSettings({
    mcpSettings: { ...cur, permissions: perms, permissionsUpdatedAt: new Date().toISOString(), permissionsUpdatedBy: by ?? null },
  });
  return perms;
}

// ── Approved activity-image registry ────────────────────────────────────────
// Owner-approved set the agent may pick from (MCP list_activity_images).
// Used-but-unapproved images are candidates only, never silently approved.

export async function getActivityImageRegistry(): Promise<ApprovedActivityImage[]> {
  const s = await getSettings();
  return parseActivityImageRegistry(((s as any).mcpSettings as Record<string, unknown>)?.activityImageRegistry);
}

export async function approveActivityImageAction(input: { url: string; caption?: string; activity: string; approvedBy: string }) {
  const next = approveActivityImage(await getActivityImageRegistry(), input);
  await updateSettings({ mcpSettings: { activityImageRegistry: next } as any });
  return next;
}

export async function removeActivityImageAction(url: string) {
  const next = removeActivityImage(await getActivityImageRegistry(), url);
  await updateSettings({ mcpSettings: { activityImageRegistry: next } as any });
  return next;
}
