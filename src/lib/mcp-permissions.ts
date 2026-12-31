/**
 * Wave 5 — MCP permission guard (pure, tested).
 *
 * By default Claude over MCP cannot change scheduling limits, campaign mode,
 * campaign status, or journey rules. The owner can toggle each permission in
 * Settings; enforcement is server-side in runTool (never UI-only), and every
 * blocked or allowed guarded change is audit-logged. MCP can never grant
 * itself permissions: writing mcpSettings is always blocked.
 */
export type McpPermissions = {
  allowSchedulingLimits: boolean;
  allowCampaignMode: boolean;
  allowCampaignStatus: boolean;
  allowJourneyRules: boolean;
  /** Complete-growth writes via MCP (A/B winner, saved replies, trigger
   *  rules, webhook endpoints, booking settings, stage moves, call logs).
   *  Read tools are always allowed; secrets are never accepted via MCP. */
  allowGrowthWrites: boolean;
};
export const MCP_PERMISSION_DEFAULTS: McpPermissions = {
  allowSchedulingLimits: false,
  allowCampaignMode: false,
  allowCampaignStatus: false,
  allowJourneyRules: false,
  allowGrowthWrites: false,
};
export const MCP_PERMISSION_LABELS: Record<keyof McpPermissions, { label: string; desc: string }> = {
  allowSchedulingLimits: {
    label: "تغيير وقت الإرسال وحدوده",
    desc: "كم رسالة باليوم وبالساعة، ومتى نرسل، والانتظار بين الرسائل.",
  },
  allowCampaignMode: {
    label: "تغيير من يقرر إن الرسالة تطلع",
    desc: "الاختيار بين: أنا أعتمد كل رسالة، أو الذكاء الاصطناعي يعتمد ويرسل، أو بحث بس بدون رسائل.",
  },
  allowCampaignStatus: {
    label: "تشغيل الحملة أو إيقافها",
    desc: "يشغل الحملة أو يوقفها أو يأرشفها. إنشاء مسودة مسموح دايم.",
  },
  allowJourneyRules: {
    label: "تغيير خطوات المتابعة",
    desc: "يغير رسائل المتابعة وتوقيتها وشروطها.",
  },
  allowGrowthWrites: {
    label: "كتابة أدوات النمو",
    desc: "اعتماد فائز A/B، الردود المحفوظة، قواعد المحفزات، نقاط Webhook، إعدادات الحجز، نقل المراحل وتسجيل المكالمات. القراءة مسموحة دايم، والمفاتيح ما تمر عبر MCP أبداً.",
  },
};

export function parseMcpPermissions(raw: unknown): McpPermissions {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const p = (r.permissions && typeof r.permissions === "object" ? r.permissions : r) as Record<string, unknown>;
  return {
    allowSchedulingLimits: p.allowSchedulingLimits === true,
    allowCampaignMode: p.allowCampaignMode === true,
    allowCampaignStatus: p.allowCampaignStatus === true,
    allowJourneyRules: p.allowJourneyRules === true,
    allowGrowthWrites: p.allowGrowthWrites === true,
  };
}

/** MCP tools that write complete-growth state — owner permission required. */
export const GROWTH_WRITE_TOOLS = new Set([
  "apply_ab_winner", "upsert_saved_reply", "delete_saved_reply",
  "upsert_trigger_rule", "evaluate_trigger_rule", "create_webhook_endpoint",
  "update_booking_settings", "move_opportunity_stage", "log_call",
  "complete_channel_task", "set_reply_intent", "save_journey", "approve_activity_images", "run_taxonomy_backfill",
]);

export type GuardAttempt = { permission: keyof McpPermissions | "self"; field: string; label: string };

const SCHEDULING_CAMPAIGN_FIELDS = ["dailyEmailLimit", "sendWindowStart", "sendWindowEnd", "sendingPaused", "followupEnabled"] as const;

function changed(before: Record<string, any> | null, args: Record<string, any>, field: string): boolean {
  if (!(field in args) || args[field] === undefined) return false;
  if (!before) {
    // Creating: only non-default guarded values count as an attempt.
    if (field === "status") return args.status !== "Draft";
    if (field === "mode") return args.mode !== "ManualApproval" && args.mode !== "ResearchOnly";
    if (field === "journey") return !!(args.journey?.enabled || args.journey?.steps?.length);
    if (field === "sendingPaused") return args.sendingPaused === true;
    if (field === "followupEnabled") return args.followupEnabled === false;
    return true;
  }
  return JSON.stringify(before[field] ?? null) !== JSON.stringify(args[field] ?? null);
}

/** Which guarded changes does this MCP call attempt? `before` is the current
 *  campaign/settings row (null on create). */
export function guardedAttempts(
  tool: string,
  args: Record<string, any>,
  before: Record<string, any> | null,
): GuardAttempt[] {
  const out: GuardAttempt[] = [];
  if (tool === "update_settings") {
    if ("resendSettings" in args && args.resendSettings !== undefined) {
      out.push({ permission: "self", field: "resendSettings", label: "إعدادات مزود الإرسال" });
    }
    if ("mcpSettings" in args && args.mcpSettings !== undefined) {
      out.push({ permission: "self", field: "mcpSettings", label: "صلاحيات MCP نفسها" });
    }
    if ("operationLimits" in args && args.operationLimits !== undefined) {
      const same = before && JSON.stringify(before.operationLimits ?? null) === JSON.stringify(args.operationLimits ?? null);
      if (!same) out.push({ permission: "allowSchedulingLimits", field: "operationLimits", label: "الحدود العامة للجدولة والإرسال" });
    }
  }
  if (GROWTH_WRITE_TOOLS.has(tool)) {
    out.push({ permission: "allowGrowthWrites", field: tool, label: `كتابة نمو عبر MCP (${tool})` });
  }
  if (tool === "upsert_campaign") {
    if (changed(before, args, "status")) out.push({ permission: "allowCampaignStatus", field: "status", label: "حالة الحملة" });
    if (changed(before, args, "mode")) out.push({ permission: "allowCampaignMode", field: "mode", label: "وضع الحملة" });
    if (changed(before, args, "journey")) out.push({ permission: "allowJourneyRules", field: "journey", label: "قواعد مسار المتابعات" });
    for (const f of SCHEDULING_CAMPAIGN_FIELDS) {
      if (changed(before, args, f)) out.push({ permission: "allowSchedulingLimits", field: f, label: `حد جدولة الحملة (${f})` });
    }
  }
  return out;
}

export function blockedAttempts(perms: McpPermissions, attempts: GuardAttempt[]): GuardAttempt[] {
  return attempts.filter((a) => a.permission === "self" || !perms[a.permission]);
}

export function guardErrorMessage(blocked: GuardAttempt[]): string {
  const labels = [...new Set(blocked.map((b) => b.label))].join("، ");
  return `ممنوع عبر MCP افتراضياً: تغيير ${labels}. هذه قرارات مالك — فعّل الإذن من الإعدادات ← ربط Claude إن أردت السماح، أو نفّذ التغيير بنفسك من الواجهة. لم يُحفظ أي تغيير من هذا الاستدعاء.`;
}

/** Masked token for display: never render the full secret in the UI. */
export function maskToken(token: string): string {
  if (!token) return "غير مُعد";
  const tail = token.slice(-4);
  return `••••••••${tail}`;
}

export const TOKEN_ROTATION_GUIDANCE =
  "إذا تبي تغير الرمز: حط قيمة جديدة لـMCP_TOKEN في Coolify، سو ديبلوي، وبعدها حط الرابط الجديد في Claude. الرابط القديم يوقف على طول، فلا تشاركه مع أحد.";

// ── Inbox reply safety + retarget selection (pure) ──────────────────────────
export function replySafety(classification: string): { canReply: boolean; warning: string | null } {
  if (classification === "requested_stop") {
    return { canReply: false, warning: "شكله يطلب نوقف نرسل له، فلا ترد عليه. المتابعة التلقائية وقفت أول ما وصل رده، بس عنوانه ما انمنع لحاله. إذا تأكدت اضغط «إضافة للممنوعين»، وبيمنع لحاله إذا ألغى الاشتراك أو اشتكى." };
  }
  if (classification === "auto_reply") {
    return { canReply: false, warning: "هذا رد تلقائي، غالباً إنه برا المكتب، وردك ما بيوصل لشخص. انتظر يرجع أو تابع بعدين." };
  }
  if (classification === "other") {
    return { canReply: true, warning: "مو واضح وش يقصد العميل. اقرأ رده، وبعدها غيّر تصنيفه أو رد عليه. تقدر ترد، والمتابعة التلقائية واقفة من يوم وصل رده فما بتسبقك رسالة." };
  }
  return { canReply: true, warning: null };
}

export type RetargetGroupKey = "cold" | "due" | "warn" | "recent";
/** Bulk retarget includes cold/due/warn only. Recent-contact (<3d) and
 *  journey-due opportunities are excluded and counted, never silently sent. */
export function retargetSelection<T extends { id: string; group: RetargetGroupKey }>(
  items: T[],
  journeyDueIds: Set<string>,
): { included: T[]; excludedRecent: number; excludedJourneyDue: number } {
  const included: T[] = [];
  let excludedRecent = 0;
  let excludedJourneyDue = 0;
  for (const it of items) {
    if (journeyDueIds.has(it.id)) { excludedJourneyDue++; continue; }
    if (it.group === "recent") { excludedRecent++; continue; }
    included.push(it);
  }
  return { included, excludedRecent, excludedJourneyDue };
}
