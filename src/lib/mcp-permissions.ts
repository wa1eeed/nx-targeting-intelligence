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
};
export const MCP_PERMISSION_DEFAULTS: McpPermissions = {
  allowSchedulingLimits: false,
  allowCampaignMode: false,
  allowCampaignStatus: false,
  allowJourneyRules: false,
};
export const MCP_PERMISSION_LABELS: Record<keyof McpPermissions, { label: string; desc: string }> = {
  allowSchedulingLimits: {
    label: "تغيير حدود الجدولة والإرسال",
    desc: "الحدود اليومية/الساعية، النافذة، التهدئة، الإيقاف المؤقت للإرسال، والحدود العامة في الإعدادات.",
  },
  allowCampaignMode: {
    label: "تغيير وضع الحملة",
    desc: "بحث فقط / اعتماد يدوي / إرسال تلقائي مقيّد.",
  },
  allowCampaignStatus: {
    label: "تغيير حالة الحملة",
    desc: "تفعيل/إيقاف/أرشفة الحملات (إنشاء مسودة يبقى مسموحاً دائماً).",
  },
  allowJourneyRules: {
    label: "تغيير قواعد المسار",
    desc: "تفعيل مسار المتابعات وخطواته ومحفزاته وإجراءاته.",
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
  };
}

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
  "لتدوير الرمز: غيّر MCP_TOKEN في بيئة الخادم (Coolify) إلى قيمة عشوائية طويلة جديدة، أعد نشر الخدمة، ثم حدّث رابط الموصّل في Claude بالرابط الجديد. الرابط القديم يتوقف فوراً بعد إعادة النشر، فلا تشارك الرابط الكامل إلا في Claude نفسه.";

// ── Inbox reply safety + retarget selection (pure) ──────────────────────────
export function replySafety(classification: string): { canReply: boolean; warning: string | null } {
  if (classification === "requested_stop") {
    return { canReply: false, warning: "يبدو أنه يطلب إيقاف المراسلة — لا تردّ. المسار الآلي توقف عند وصول رده، لكن العنوان لا يدخل قائمة المنع تلقائياً من نص الرد: أضفه للمنع بزر «إضافة لقائمة المنع» إن تأكدت، أو يمنع تلقائياً إن استخدم رابط إلغاء الاشتراك أو اشتكى." };
  }
  if (classification === "auto_reply") {
    return { canReply: false, warning: "رد آلي (خارج المكتب غالباً) — الرد عليه لا يصل لإنسان. انتظر عودته أو تابع لاحقاً." };
  }
  if (classification === "other") {
    return { canReply: true, warning: "يحتاج مراجعة: التصنيف الآلي لم يحسم قصد العميل. اقرأ الرد، ثم أعد تصنيفه أو ردّ عليه — الرد مسموح، والمسار الآلي متوقف منذ وصول رده فلا متابعات آلية تسبقك." };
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
