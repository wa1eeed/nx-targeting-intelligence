"use server";
import { revalidatePath } from "next/cache";
import { updateSettings } from "@/lib/services/settings";
import { logOperation } from "@/lib/services/logger";
import { parseDailyLimit } from "@/lib/services/campaign-gates";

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
  setJson("offerings", []);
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
    const daily = parseDailyLimit(formData.get("limit_maxEmailsPerDay"), 20);
    data.operationLimits = {
      ...prev,
      maxCompaniesPerRun: Number(formData.get("limit_maxCompaniesPerRun")) || 15,
      // Explicit 0 stays 0 (= sending off); never silently reset to 20.
      // Same value as the scheduling section's global daily cap — keep in sync.
      maxEmailsPerDay: daily,
      globalDailyLimit: daily,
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
    healthAutoStop: formData.get("healthAutoStop") === "on",
    bounceStopPct: num("bounceStopPct", prev.bounceStopPct),
    complaintStopPct: num("complaintStopPct", prev.complaintStopPct),
    healthMinSample: num("healthMinSample", prev.healthMinSample),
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

/** Wave 5: owner-only MCP permission toggles (MCP itself can never set these). */
export async function saveMcpPermissionsAction(formData: FormData) {
  const by = (await getSession())?.email;
  const perms = {
    allowSchedulingLimits: formData.get("allowSchedulingLimits") === "on",
    allowCampaignMode: formData.get("allowCampaignMode") === "on",
    allowCampaignStatus: formData.get("allowCampaignStatus") === "on",
    allowJourneyRules: formData.get("allowJourneyRules") === "on",
  };
  await saveMcpPermissions(perms, by);
  await logOperation({
    tool: "ui.mcp_permissions", source: "ui",
    summary: `${by ?? "المالك"} حدّث صلاحيات MCP: ${Object.entries(perms).map(([k, v]) => `${k}=${v ? "مسموح" : "ممنوع"}`).join("، ")}`,
  });
  setFlash("حُفظت صلاحيات MCP — تُفرض على الخادم فوراً");
  revalidatePath("/settings");
}
