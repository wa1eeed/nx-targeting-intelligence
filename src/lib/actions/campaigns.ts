"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { upsertCampaign, setCampaignStatus, deleteCampaign, setCampaignAssets } from "@/lib/services/campaigns";
import { logOperation } from "@/lib/services/logger";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function parseJsonArray(v: FormDataEntryValue | null): unknown[] {
  try {
    const parsed = JSON.parse(String(v ?? "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCampaignAssetsAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const media = parseJsonArray(formData.get("media"));
  const attachments = parseJsonArray(formData.get("attachments"));
  await setCampaignAssets(id, { media, attachments });
  await logOperation({ tool: "ui.save_campaign_assets", source: "ui", summary: `مرفقات افتراضية للحملة ${id}: ${media.length} وسيط، ${attachments.length} ملف` });
  revalidatePath(`/campaigns/${id}`);
}

export async function saveCampaignJourneyAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const enabled = formData.get("enabled") === "on";
  const steps = parseJsonArray(formData.get("steps"));
  await upsertCampaign({ id, journey: { enabled, steps } });
  await logOperation({ tool: "ui.save_campaign_journey", source: "ui", summary: `مسار الحملة ${id}: ${steps.length} خطوة (${enabled ? "مُفعّل" : "متوقف"})` });
  revalidatePath(`/campaigns/${id}`);
}

export async function toggleCampaignAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !status) return;
  const by = (await getSession())?.email;
  await setCampaignStatus(id, status, by);
  const verb = status === "Paused" ? "أوقف الحملة" : status === "Active" ? "شغّل الحملة" : `حالة الحملة ← ${status}`;
  await logOperation({ tool: "ui.toggle_campaign", source: "ui", summary: `${by ?? "مستخدم"} ${verb} (${id})` });
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${id}`);
}

export async function deleteCampaignAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const c = await deleteCampaign(id);
  await logOperation({ tool: "ui.delete_campaign", source: "ui", summary: `حذف حملة: ${c?.name ?? id}` });
  revalidatePath("/campaigns");
  redirect("/campaigns");
}

const NUM = (v: FormDataEntryValue | null, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

export async function saveCampaignAction(formData: FormData) {
  const id = String(formData.get("id") ?? "") || undefined;
  const data = {
    id,
    name: String(formData.get("name") ?? "").trim(),
    objective: String(formData.get("objective") ?? ""),
    product: String(formData.get("product") ?? ""),
    targetDescription: String(formData.get("targetDescription") ?? ""),
    geoMarket: String(formData.get("geoMarket") ?? ""),
    targetingCriteria: String(formData.get("targetingCriteria") ?? ""),
    needSignals: String(formData.get("needSignals") ?? ""),
    exclusionCriteria: String(formData.get("exclusionCriteria") ?? ""),
    preferredSources: String(formData.get("preferredSources") ?? ""),
    extraInstructions: String(formData.get("extraInstructions") ?? ""),
    minQualification: NUM(formData.get("minQualification"), 50),
    companiesPerRun: NUM(formData.get("companiesPerRun"), 10),
    dailyEmailLimit: NUM(formData.get("dailyEmailLimit"), 20),
    sendWindowStart: String(formData.get("sendWindowStart") ?? "09:00"),
    sendWindowEnd: String(formData.get("sendWindowEnd") ?? "17:00"),
    priority: String(formData.get("priority") ?? "Medium"),
    status: String(formData.get("status") ?? "Draft"),
    mode: String(formData.get("mode") ?? "ManualApproval"),
    followupEnabled: formData.get("followupEnabled") === "on",
    sendingPaused: formData.get("sendingPaused") === "on",
  };
  if (!data.name) return;
  // Keep the pause stamp consistent with the resulting state: set when newly
  // blocked (preserving an existing "since" time), cleared when fully active.
  const blocked = data.sendingPaused || ["Paused", "Archived", "Draft"].includes(data.status);
  const prev = id ? await prisma.campaign.findUnique({ where: { id }, select: { pausedAt: true, pausedBy: true } }) : null;
  (data as any).pausedAt = blocked ? (prev?.pausedAt ?? new Date()) : null;
  (data as any).pausedBy = blocked ? (prev?.pausedBy ?? (await getSession())?.email ?? null) : null;
  const c = await upsertCampaign(data);
  await logOperation({ tool: "ui.save_campaign", source: "ui", summary: `حفظ حملة: ${c.name}` });
  revalidatePath("/campaigns");
  redirect(`/campaigns/${c.id}`);
}
