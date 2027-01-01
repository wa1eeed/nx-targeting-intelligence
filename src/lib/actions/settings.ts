"use server";
import { revalidatePath } from "next/cache";
import { updateSettings } from "@/lib/services/settings";
import { logOperation } from "@/lib/services/logger";

function parseJson(v: FormDataEntryValue | null, fallback: unknown) {
  if (!v) return fallback;
  try {
    return JSON.parse(String(v));
  } catch {
    return fallback;
  }
}

export async function saveSettingsAction(formData: FormData) {
  // Only patch fields the form actually submitted, so absent fields are never
  // overwritten with empty values.
  const data: Record<string, unknown> = {};
  const setStr = (k: string) => {
    if (formData.get(k) !== null) data[k] = String(formData.get(k) ?? "");
  };
  const setJson = (k: string, fallback: unknown) => {
    if (formData.get(k) !== null) data[k] = parseJson(formData.get(k), fallback);
  };
  setStr("claudeGeneralInstructions");
  setStr("researchPolicy");
  setStr("marketingPolicy");
  setStr("followupPolicy");
  setJson("emailTemplates", []);

  // Friendly company-profile form → JSON object.
  if (formData.get("company_legalName") !== null) {
    const cp: Record<string, string> = {};
    for (const k of ["legalName", "about", "website", "email"]) {
      const v = String(formData.get(`company_${k}`) ?? "").trim();
      if (v) cp[k] = v;
    }
    data.companyProfile = cp;
  }
  // Friendly operation-limits form → JSON object. Merge over the existing
  // operationLimits so scheduling keys (Wave 2) are never wiped by this tab.
  if (formData.get("limit_maxCompaniesPerRun") !== null) {
    const { getSettings } = await import("@/lib/services/settings");
    const prev = ((await getSettings()).operationLimits ?? {}) as Record<string, unknown>;
    data.operationLimits = {
      // Spread prev FIRST and never write the daily-limit keys here: the one
      // place for sending limits is Settings → وقت الإرسال وحدوده
      // (saveSchedulingAction). Saving this tab must preserve
      // globalDailyLimit/maxEmailsPerDay exactly — an absent field used to
      // parse to 20 and silently reset the owner's cap (2026-12-30).
      ...prev,
      maxCompaniesPerRun: Number(formData.get("limit_maxCompaniesPerRun")) || 15,
      researchDepth: String(formData.get("limit_researchDepth") ?? "standard"),
    };
  }

  await updateSettings(data);
  await logOperation({ tool: "ui.save_settings", source: "ui", summary: "تحديث الإعدادات والمعرفة التجارية" });
  setFlash("حُفظت الإعدادات والمعرفة التجارية");
  revalidatePath("/settings");
  return { ok: true };
}

import { getSchedulingConfig, saveSchedulingConfig } from "@/lib/services/settings";
import { parseSchedulingConfig } from "@/lib/services/scheduling";
import { setFlash } from "@/lib/flash";
import { saveMcpPermissions } from "@/lib/services/settings";
import { getSession } from "@/lib/auth";

/** Save the global scheduling defaults (Wave 2). Every value here is
 *  enforced by eligibility/journey/dispatch — see services/scheduling.ts. */
export async function saveSchedulingAction(formData: FormData) {
  const prev = await getSchedulingConfig();
  const num = (k: string, d: number) => {
    const v = formData.get(k);
    if (v === null || v === "") return d;
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };
  const days = formData.getAll("sendDays").map((d) => Number(d)).filter((d) => d >= 0 && d <= 6);
  const next = parseSchedulingConfig({
    ...prev,
    masterAutoSend: formData.get("masterAutoSend") === "on",
    sendDays: days.length ? days : prev.sendDays,
    windowStart: String(formData.get("windowStart") ?? prev.windowStart),
    windowEnd: String(formData.get("windowEnd") ?? prev.windowEnd),
    globalDailyLimit: num("globalDailyLimit", prev.globalDailyLimit),
    campaignDailyLimit: num("campaignDailyLimit", prev.campaignDailyLimit),
    hourlyLimit: num("hourlyLimit", prev.hourlyLimit),
    campaignHourlyLimit: num("campaignHourlyLimit", prev.campaignHourlyLimit),
    spacingMinutes: num("spacingMinutes", prev.spacingMinutes),
    cooldownHours: num("cooldownHours", prev.cooldownHours),
    autoSendApproved: formData.get("autoSendApproved") === "on",
    retryMax: num("retryMax", prev.retryMax),
    retryBackoffMinutes: num("retryBackoffMinutes", prev.retryBackoffMinutes),
    overdueReviewDays: num("overdueReviewDays", prev.overdueReviewDays),
    maxMessagesPerClient: num("maxMessagesPerClient", prev.maxMessagesPerClient),
    maxJourneyDays: num("maxJourneyDays", prev.maxJourneyDays),
    bulkBatchSize: num("bulkBatchSize", prev.bulkBatchSize),
    bulkApprovedOnly: formData.get("bulkApprovedOnly") === "on",
    bulkOnePerCompany: formData.get("bulkOnePerCompany") === "on",
    autoReplyBehavior: String(formData.get("autoReplyBehavior") ?? "continue"),
    autoReplyDeferDays: num("autoReplyDeferDays", prev.autoReplyDeferDays),
    // Delivery-stop settings live in «سلامة الإرسال» and are saved by
    // saveDeliveryStopSettingsAction; spreading prev above preserves them.
  });
  await saveSchedulingConfig(next);
  await logOperation({
    tool: "ui.save_scheduling", source: "ui",
    summary: `حفظ إعدادات الجدولة العامة: آلي=${next.masterAutoSend ? "شغال" : "موقف"}، نافذة ${next.windowStart}–${next.windowEnd}، حد عام ${next.globalDailyLimit}/يوم`,
  });
  setFlash("تم حفظ إعدادات الجدولة — تُفرض من الإرسال الجاي");
  revalidatePath("/settings");
  revalidatePath("/followups");
}


/** Save the one delivery-stop rule from Settings → سلامة الإرسال.
 *  Only these fields change; sending limits, window, approval modes and
 *  campaign settings are preserved exactly as they were. */
export async function saveDeliveryStopSettingsAction(formData: FormData) {
  const prev = await getSchedulingConfig();
  const num = (k: string, d: number) => {
    const v = formData.get(k);
    if (v === null || v === "") return d;
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };
  const next = parseSchedulingConfig({
    ...prev,
    stopAutomatedOnHighBounce: formData.get("stopAutomatedOnHighBounce") === "on",
    bounceStopScope: String(formData.get("bounceStopScope") ?? prev.bounceStopScope),
    bounceRateWindowDays: num("bounceRateWindowDays", prev.bounceRateWindowDays),
    bounceRateMaxPct: num("bounceRateMaxPct", prev.bounceRateMaxPct),
    bounceRateMinSent: num("bounceRateMinSent", prev.bounceRateMinSent),
    stopAutomatedOnHighComplaints: formData.get("stopAutomatedOnHighComplaints") === "on",
    complaintRateMaxPct: num("complaintRateMaxPct", prev.complaintRateMaxPct),
    blockRepeatedBounceDomain: formData.get("blockRepeatedBounceDomain") === "on",
    domainBounceWindowDays: num("domainBounceWindowDays", prev.domainBounceWindowDays),
    domainBounceMinCount: num("domainBounceMinCount", prev.domainBounceMinCount),
    domainBounceMinSharePct: num("domainBounceMinSharePct", prev.domainBounceMinSharePct),
  });
  await saveSchedulingConfig(next);
  await logOperation({
    tool: "ui.save_delivery_stop_settings", source: "ui",
    summary: `حفظ إعدادات إيقاف الإرسال عند ارتفاع الارتداد: ${next.stopAutomatedOnHighBounce ? "شغال" : "مقفل"}، الحد ${next.bounceRateMaxPct}% آخر ${next.bounceRateWindowDays} أيام بعد ${next.bounceRateMinSent} رسالة، النطاق ${next.bounceStopScope === "new_addresses_only" ? "عناوين جديدة فقط" : "كل الرسائل التلقائية"}`,
  });
  setFlash("تم حفظ إعدادات إيقاف الإرسال — تُطبق من محاولة الإرسال الجاية");
  revalidatePath("/settings");
  revalidatePath("/followups");
  revalidatePath("/messages");
}

/** Wave 5: owner-only MCP permission toggles (MCP itself can never set these). */
export async function saveMcpPermissionsAction(formData: FormData) {
  const by = (await getSession())?.email;
  const perms = {
    allowSchedulingLimits: formData.get("allowSchedulingLimits") === "on",
    allowCampaignMode: formData.get("allowCampaignMode") === "on",
    allowCampaignStatus: formData.get("allowCampaignStatus") === "on",
    allowJourneyRules: formData.get("allowJourneyRules") === "on",
    allowGrowthWrites: formData.get("allowGrowthWrites") === "on",
  };
  await saveMcpPermissions(perms, by);
  await logOperation({
    tool: "ui.mcp_permissions", source: "ui",
    summary: `${by ?? "المالك"} حدّث صلاحيات MCP: ${Object.entries(perms).map(([k, v]) => `${k}=${v ? "مسموح" : "ممنوع"}`).join("، ")}`,
  });
  setFlash("حُفظت صلاحيات MCP — تُفرض على الخادم فوراً");
  revalidatePath("/settings");
}

/** Wave 6: email templates editor (Setting.emailTemplates JSON). */
export async function saveEmailTemplatesAction(formData: FormData) {
  const raw = parseJson(formData.get("emailTemplates"), []);
  const list = (Array.isArray(raw) ? raw : [])
    .filter((t: any) => t && String(t.name ?? "").trim())
    .map((t: any, i: number) => ({
      id: String(t.id ?? `tpl-${Date.now()}-${i}`),
      name: String(t.name).trim().slice(0, 120),
      subject: String(t.subject ?? "").slice(0, 300),
      body: String(t.body ?? "").slice(0, 20000),
      language: String(t.language ?? "ar"),
    }))
    .slice(0, 100);
  await updateSettings({ emailTemplates: list });
  await logOperation({ tool: "ui.save_email_templates", source: "ui", summary: `حفظ قوالب البريد (${list.length})` });
  setFlash(`حُفظت قوالب البريد (${list.length})`);
  revalidatePath("/settings");
}

/** Wave 6: lessons (learnings) viewer/editor — edit/delete/add entries. */
export async function saveLearningsAction(formData: FormData) {
  const raw = parseJson(formData.get("learnings"), []);
  const list = (Array.isArray(raw) ? raw : [])
    .filter((l: any) => l && String(l.note ?? "").trim())
    .map((l: any) => ({
      note: String(l.note).trim().slice(0, 2000),
      context: l.context ? String(l.context).slice(0, 500) : null,
      at: l.at ?? new Date().toISOString(),
      source: l.source ? String(l.source).slice(0, 300) : null,
      confidence: typeof l.confidence === "number" ? Math.max(0, Math.min(100, Math.round(l.confidence))) : null,
      // Owner saving from Settings is the approval gate: status comes from
      // his approve/reject buttons; anything else stays pending.
      status: l.status === "approved" || l.status === "rejected" ? l.status : "pending",
    }))
    .slice(0, 200);
  await updateSettings({ learnings: list });
  await logOperation({ tool: "ui.save_learnings", source: "ui", summary: `حفظ التعليمات المعتمدة (${list.length})` });
  setFlash(`حُفظت التعليمات المعتمدة (${list.length})`);
  revalidatePath("/instructions");
  revalidatePath("/settings");
  revalidatePath("/");
}

import { approveActivityImageAction as approveImg, removeActivityImageAction as removeImg } from "@/lib/services/settings";

/** Owner approves one activity image into the registry (settings UI). */
export async function approveActivityImageFormAction(formData: FormData) {
  const by = (await getSession())?.email ?? "owner";
  await approveImg({
    url: String(formData.get("url") ?? ""),
    caption: String(formData.get("caption") ?? ""),
    activity: String(formData.get("activity") ?? ""),
    approvedBy: by,
  });
  await logOperation({ tool: "ui.approve_activity_image", source: "ui", summary: "اعتماد صورة نشاط في السجل" });
  setFlash("اعتمدت الصورة في سجل صور الأنشطة");
  revalidatePath("/settings");
}

export async function removeActivityImageFormAction(formData: FormData) {
  await removeImg(String(formData.get("url") ?? ""));
  await logOperation({ tool: "ui.remove_activity_image", source: "ui", summary: "إزالة صورة نشاط من السجل" });
  setFlash("أزيلت الصورة من سجل الاعتماد");
  revalidatePath("/settings");
}

/** AI provider API layer (SaaS phase 1): optional, disabled by default. */
export async function saveAiProviderAction(formData: FormData) {
  const { saveAiProvider } = await import("@/lib/services/ai-access");
  const provider = String(formData.get("provider") ?? "") as "anthropic" | "openai";
  if (!["anthropic", "openai"].includes(provider)) return;
  const state = await saveAiProvider({
    provider,
    enabled: formData.get("enabled") === "on",
    model: String(formData.get("model") ?? ""),
    apiKey: String(formData.get("apiKey") ?? ""),
  });
  await logOperation({ tool: "ui.ai_provider", source: "ui", summary: `مزود ذكاء اصطناعي ${provider}: ${state.enabled ? "مفعّل" : "معطّل"} (${state.model})` });
  setFlash(state.hasKey ? "حُفظ المزود ومفتاحه مشفراً" : "حُفظ المزود — ما فيه مفتاح للحين، والمنصة تشتغل بدونه");
  revalidatePath("/settings");
}

export async function testAiProviderAction(formData: FormData) {
  const { testAiProvider } = await import("@/lib/services/ai-access");
  const provider = String(formData.get("provider") ?? "") as "anthropic" | "openai";
  if (!["anthropic", "openai"].includes(provider)) return;
  const r = await testAiProvider(provider);
  setFlash(r.message, r.ok ? "success" : "error");
  revalidatePath("/settings");
}

/** Public API keys: plain key shown once via flash, hash stored only. */
export async function createApiKeyAction(formData: FormData) {
  const { createApiKey } = await import("@/lib/services/ai-access");
  const perms = ["read", "write", "send"].filter((p) => formData.get(`perm_${p}`) === "on") as ("read" | "write" | "send")[];
  const { plain } = await createApiKey(String(formData.get("name") ?? ""), perms);
  await logOperation({ tool: "ui.api_key_create", source: "ui", summary: "إنشاء مفتاح API عام" });
  setFlash(`مفتاحك الجديد — انسخه الحين، ما بيظهر مرة ثانية: ${plain}`, "info");
  revalidatePath("/settings");
}

export async function revokeApiKeyAction(formData: FormData) {
  const { revokeApiKey } = await import("@/lib/services/ai-access");
  await revokeApiKey(String(formData.get("id") ?? ""));
  await logOperation({ tool: "ui.api_key_revoke", source: "ui", summary: "إلغاء مفتاح API عام" });
  setFlash("أُلغي المفتاح — أي نظام يستخدمه بيوقف فوراً", "info");
  revalidatePath("/settings");
}
