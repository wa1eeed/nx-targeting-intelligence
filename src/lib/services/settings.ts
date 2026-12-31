import { parseActivityImageRegistry, approveActivityImage, removeActivityImage, type ApprovedActivityImage } from "@/lib/activity-images";
import { prisma } from "@/lib/prisma";
import { parseMcpPermissions, type McpPermissions } from "@/lib/mcp-permissions";
import {
  parseSchedulingConfig,
  schedulingConfigToLimits,
  resolveEffectiveScheduling,
  effectiveCaps,
  dispatcherStateAr,
  GOVERNING_LAYER_AR,
  sendDaysLabel,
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
    // offerings/products/pricing/idealCustomers: catalog deleted from UI
    // (owner 2026-12-31); columns dormant, writes closed, no data loss.
    // Dead legacy fields, read nowhere
    // (settings audit 2026-12-31). Columns kept, writes closed, no data loss.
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

export async function appendLearning(
  note: string,
  context?: string,
  source?: string,
  confidence?: number,
) {
  const s = await getSettings();
  const learnings = Array.isArray(s.learnings) ? (s.learnings as unknown[]) : [];
  // AI-proposed lessons start pending («اقتراح غير معتمد»): they reach the
  // workspace context only after the owner approves them in Settings.
  learnings.unshift({
    note,
    context: context ?? null,
    at: new Date().toISOString(),
    source: source ?? null,
    confidence: typeof confidence === "number" ? confidence : null,
    status: "pending",
  });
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

/** Bulk owner approval (2026-12-29): approve several candidate images in
 *  one write, each with its own documented activity. Images without an
 *  activity or a non-https URL are skipped and reported, never approved. */
export async function approveActivityImagesAction(
  inputs: Array<{ url: string; caption?: string; activity: string }>,
  approvedBy: string,
) {
  let registry = await getActivityImageRegistry();
  const approved: string[] = [];
  const skipped: Array<{ url: string; reason: string }> = [];
  for (const input of inputs) {
    const url = (input.url ?? "").trim();
    const activity = (input.activity ?? "").trim();
    if (!url.startsWith("https://")) { skipped.push({ url, reason: "الرابط مو https" }); continue; }
    if (!activity) { skipped.push({ url, reason: "ما لها نشاط موثق" }); continue; }
    registry = approveActivityImage(registry, { url, caption: input.caption, activity, approvedBy });
    approved.push(url);
  }
  if (approved.length) {
    await updateSettings({ mcpSettings: { activityImageRegistry: registry } as any });
  }
  return { approvedCount: approved.length, approved, skipped, registryCount: registry.length, registry };
}

export async function removeActivityImageAction(url: string) {
  const next = removeActivityImage(await getActivityImageRegistry(), url);
  await updateSettings({ mcpSettings: { activityImageRegistry: next } as any });
  return next;
}

/**
 * Activity-image catalog for MCP (2026-12-29 root-cause fix): the registry
 * alone read as ZERO via MCP because images actually used in sent mail
 * were never registered — they only appeared as candidates in Settings.
 * The catalog returns BOTH, clearly labelled: owner-approved images (the
 * only set the agent may pick freely) and used-in-mail candidates (real
 * images already sent to customers, awaiting owner approval per activity).
 * Candidates are never silently promoted to approved.
 */
export async function getActivityImagesCatalog(activity?: string) {
  const { collectActivityImages } = await import("@/lib/activity-images");
  const approvedAll = await getActivityImageRegistry();
  const rows = await prisma.emailMessage.findMany({
    where: { direction: "Outbound" },
    select: { media: true, status: true, sentAt: true }, orderBy: { createdAt: "desc" }, take: 1000,
  }).catch(() => [] as Array<{ media: unknown; status: string; sentAt: Date | null }>);
  const approvedUrls = new Set(approvedAll.map((i) => i.url));
  const usedAll = collectActivityImages(rows)
    .filter((i) => !approvedUrls.has(i.url))
    .map((i) => ({
      ...i,
      status: "candidate" as const,
      requiresOwnerApproval: true,
      usedInSentMail: i.sentUses > 0,
      statusAr: i.sentUses > 0
        ? `مستعملة فعلياً في ${i.sentUses} رسالة مرسلة قبل وجود سجل الاعتماد — غير معتمدة بعد، وتحتاج اعتماد المالك بنشاطها قبل أي إعادة استعمال`
        : "ظهرت في مسودات فقط وما انرسلت — غير معتمدة، وتحتاج اعتماد المالك بنشاطها قبل أول استعمال",
    }));
  const match = (text: string) =>
    !activity || text.includes(activity) || activity.includes(text);
  const approved = approvedAll
    .filter((i) => match(i.activity))
    .map((i) => ({ ...i, status: "approved" as const, requiresOwnerApproval: false, statusAr: "معتمدة من المالك بنشاطها" }));
  const candidates = usedAll.filter((i) => match(i.caption));
  return {
    approved,
    candidates,
    totalApproved: approvedAll.length,
    totalCandidates: usedAll.length,
    rule: "approved-only for free picking; candidates are images already used in sent mail (sentUses) or drafts only (draftUses) and need owner approval for their activity before reuse — usage is not approval and candidates are never silently promoted; never force-fit another activity's image",
  };
}

// ── Dispatcher control (2026-12-29) ────────────────────────────────────────
// Root cause of "dispatcher unreliable via MCP": there was NO dispatcher
// tool at all — the only path was update_settings with raw operationLimits,
// which is permission-guarded off by default and bypassed the scheduling
// save path (no auto-dispatch since-stamp, no read-back). These functions
// are the single reliable control: read the true state, flip ONLY the
// master switch through saveSchedulingConfig (every owner limit/window
// preserved), and read back what actually persisted.

export type DispatcherCampaignLimits = {
  campaignId: string;
  name: string;
  status: string;
  sendingPaused: boolean;
  /** Effective (governing) values for THIS campaign. */
  campaignDailyLimit: number;
  campaignHourlyLimit: number;
  /** min(global, campaign) — the cap that actually binds this campaign. */
  effectiveDailyCap: number;
  effectiveHourlyCap: number;
  dailyGovernedBy: "campaign" | "global" | "equal";
  hourlyGovernedBy: "campaign" | "global" | "equal" | "none";
  windowStart: string;
  windowEnd: string;
  sendDays: number[];
  sendDaysLabel: string;
  spacingMinutes: number;
  sources: Record<string, "global" | "custom">;
};

export type DispatcherStatus = {
  masterAutoSend: boolean;
  autoSendApproved: boolean;
  autoSendApprovedSince: string | null;
  /** Global layer: defaults for campaigns without overrides + overall
   *  safety ceiling. NOT any single campaign's limits — see campaigns[]. */
  sendDays: number[];
  windowStart: string;
  windowEnd: string;
  globalDailyLimit: number;
  hourlyLimit: number;
  spacingMinutes: number;
  globalLayerAr: string;
  governingLayerAr: string;
  campaigns: DispatcherCampaignLimits[];
  /** Current state of the owner's delivery stop rule. Internal name kept
   *  for compatibility; owner-facing words describe the action plainly. */
  bounceGuard: {
    titleAr: string; enabled: boolean; scope: "all" | "new_addresses_only";
    blocked: boolean; bounceBlocked: boolean; complaintBlocked: boolean;
    windowDays: number; sent: number; bounced: number;
    bounceRatePct: number; maxRatePct: number; minSample: number;
    complaintsEnabled: boolean; complained: number; complaintRatePct: number;
    complaintMaxRatePct: number;
    reasonAr: string | null; nextStepAr: string | null; settingsAr: string;
  } | null;
  automatedSendingBlockedNow: boolean;
  schedulerHeartbeatAt: Date | null;
  stateAr: string;
};

export async function getDispatcherStatus(): Promise<DispatcherStatus> {
  const cfg = await getSchedulingConfig();
  const { getSchedulerHeartbeat } = await import("./journey");
  const heartbeat = await getSchedulerHeartbeat().catch(() => null);
  const { getBounceGuardState } = await import("./email-gate");
  const bounceGuard = await getBounceGuardState().catch(() => null);
  const campaignRows = await prisma.campaign.findMany({
    where: { status: "Active" },
    select: { id: true, name: true, status: true, sendingPaused: true, schedulingOverrides: true },
    orderBy: { updatedAt: "desc" }, take: 20,
  }).catch(() => [] as any[]);
  const campaigns: DispatcherCampaignLimits[] = campaignRows.map((c: any) => {
    const eff = resolveEffectiveScheduling(cfg, c.schedulingOverrides);
    const caps = effectiveCaps(cfg, eff);
    return {
      campaignId: c.id, name: c.name, status: c.status, sendingPaused: Boolean(c.sendingPaused),
      campaignDailyLimit: eff.campaignDailyLimit,
      campaignHourlyLimit: eff.campaignHourlyLimit,
      effectiveDailyCap: caps.dailyCap,
      effectiveHourlyCap: caps.hourlyCap,
      dailyGovernedBy: caps.dailyGovernedBy,
      hourlyGovernedBy: caps.hourlyGovernedBy,
      windowStart: eff.windowStart, windowEnd: eff.windowEnd,
      sendDays: eff.sendDays, sendDaysLabel: sendDaysLabel(eff.sendDays),
      spacingMinutes: eff.spacingMinutes,
      sources: eff.sources,
    };
  });
  return {
    masterAutoSend: cfg.masterAutoSend,
    autoSendApproved: cfg.autoSendApproved,
    autoSendApprovedSince: cfg.autoSendApprovedSince,
    sendDays: cfg.sendDays,
    windowStart: cfg.windowStart,
    windowEnd: cfg.windowEnd,
    globalDailyLimit: cfg.globalDailyLimit,
    hourlyLimit: cfg.hourlyLimit,
    spacingMinutes: cfg.spacingMinutes,
    globalLayerAr: `الطبقة العامة: سقف إجمالي ${cfg.globalDailyLimit}/يوم و${cfg.hourlyLimit}/ساعة، ونافذة افتراضية ${cfg.windowStart}–${cfg.windowEnd} (${sendDaysLabel(cfg.sendDays)}) للحملات بلا تخصيص — هذي مو حدود أي حملة مخصصة.`,
    governingLayerAr: GOVERNING_LAYER_AR,
    campaigns,
    bounceGuard,
    // With «new addresses only», follow-ups still go out, so automated
    // sending as a whole is not blocked; stateAr says exactly what waits.
    automatedSendingBlockedNow: Boolean(
      cfg.masterAutoSend && bounceGuard?.blocked &&
      (bounceGuard.complaintBlocked || bounceGuard.scope === "all"),
    ),
    schedulerHeartbeatAt: heartbeat,
    stateAr: dispatcherStateAr({
      masterAutoSend: cfg.masterAutoSend,
      windowStart: cfg.windowStart, windowEnd: cfg.windowEnd,
      globalDailyLimit: cfg.globalDailyLimit, bounceGuard,
    }),
  };
}

/**
 * Start/stop automated dispatch reliably. Stopping is always safe.
 * Starting re-stamps autoSendApprovedSince (when auto-dispatch of approved
 * mail is on) so a backlog approved while stopped never bursts out;
 * explicitly requeued structural failures still dispatch (owner decision).
 * No limit, window, day, spacing or approval mode is changed.
 */
export async function setDispatcherEnabled(enabled: boolean, by: string): Promise<DispatcherStatus> {
  const cfg = await getSchedulingConfig();
  const next = { ...cfg, masterAutoSend: enabled };
  if (enabled && !cfg.masterAutoSend && cfg.autoSendApproved) {
    next.autoSendApprovedSince = new Date().toISOString();
  }
  await saveSchedulingConfig(next);
  const { logOperation } = await import("./logger");
  await logOperation({
    tool: "dispatcher.set_enabled", source: "system",
    summary: `${enabled ? "شُغّل" : "أُوقف"} الإرسال التلقائي بواسطة ${by} — الحدود والنافذة ما تغيرت`,
    detail: { enabled, by, autoSendApprovedSince: next.autoSendApprovedSince },
  }).catch(() => {});
  return getDispatcherStatus();
}
