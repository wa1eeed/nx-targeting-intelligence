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
  // Friendly operation-limits form → JSON object.
  if (formData.get("limit_maxCompaniesPerRun") !== null) {
    data.operationLimits = {
      maxCompaniesPerRun: Number(formData.get("limit_maxCompaniesPerRun")) || 15,
      // Explicit 0 stays 0 (= sending off); never silently reset to 20.
      maxEmailsPerDay: parseDailyLimit(formData.get("limit_maxEmailsPerDay"), 20),
      researchDepth: String(formData.get("limit_researchDepth") ?? "standard"),
    };
  }

  await updateSettings(data);
  await logOperation({ tool: "ui.save_settings", source: "ui", summary: "تحديث الإعدادات والمعرفة التجارية" });
  revalidatePath("/settings");
  return { ok: true };
}
