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
  setJson("companyProfile", {});
  setJson("offerings", []);
  setJson("products", []);
  setJson("pricing", []);
  setJson("idealCustomers", []);
  setJson("operationLimits", {});
  setJson("resendSettings", {});
  setJson("mcpSettings", {});

  await updateSettings(data);
  await logOperation({ tool: "ui.save_settings", source: "ui", summary: "تحديث الإعدادات والمعرفة التجارية" });
  revalidatePath("/settings");
  return { ok: true };
}
