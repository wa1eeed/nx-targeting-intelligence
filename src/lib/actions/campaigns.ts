"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { upsertCampaign, setCampaignStatus, deleteCampaign, setCampaignAssets } from "@/lib/services/campaigns";
import { logOperation } from "@/lib/services/logger";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { setFlash } from "@/lib/flash";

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
  setFlash("حُفظت مرفقات الحملة الافتراضية");
  revalidatePath(`/campaigns/${id}`);
}

export async function saveCampaignJourneyAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const enabled = formData.get("enabled") === "on";
  const steps = parseJsonArray(formData.get("steps"));
  await upsertCampaign({ id, journey: { enabled, steps } });
  await logOperation({ tool: "ui.save_campaign_journey", source: "ui", summary: `مسار الحملة ${id}: ${steps.length} خطوة (${enabled ? "مُفعّل" : "متوقف"})` });
  setFlash(enabled ? "حُفظ المسار وهو مُفعّل" : "حُفظ المسار وهو متوقف");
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
  setFlash(status === "Paused" ? "أُوقفت الحملة — توقف كل ما يتعلق بها: بحث ومسودات وجدولة وإرسال، ويستأنف من لحظة تشغيلها" : status === "Active" ? "شُغّلت الحملة" : "حُدّثت حالة الحملة", "info");
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${id}`);
}

export async function archiveCampaignAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const { archiveCampaign, unarchiveCampaign } = await import("@/lib/services/campaign-lifecycle");
  const by = (await getSession())?.email;
  const unarchive = formData.get("unarchive") === "1";
  const c = unarchive ? await unarchiveCampaign(id, by) : await archiveCampaign(id, by);
  setFlash(unarchive ? "رجعت الحملة من الأرشيف موقوفة — شغّلها بنفسك متى بغيت" : "أُرشفت الحملة — توقف كل شغلها وانحفظ تاريخها، وتقدر ترجعها من فلتر المؤرشفة", "info");
  revalidatePath("/campaigns"); revalidatePath(`/campaigns/${id}`);
}

export async function deleteCampaignAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const c = await deleteCampaign(id, {
    hardDeleteCompanies: formData.get("hardDeleteCompanies") === "on",
    hardDeleteOpportunities: formData.get("hardDeleteOpportunities") === "on",
    by: (await getSession())?.email,
  });
  await logOperation({ tool: "ui.delete_campaign", source: "ui", summary: `حذف حملة: ${c?.name ?? id}` });
  setFlash("انحذفت الحملة — العملاء المحتملون بقوا موسومين بمصدرهم والفرص أُرشفت بسبب «انحذفت الحملة»", "info");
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
    priority: String(formData.get("priority") ?? "Medium"),
    status: String(formData.get("status") ?? "Draft"),
    mode: String(formData.get("mode") ?? "ManualApproval"),
    followupEnabled: formData.get("followupEnabled") === "on",
    sendingPaused: formData.get("sendingPaused") === "on",
  };
  if (!data.name) { setFlash("اسم الحملة إلزامي", "error"); return; }
  // Wizard journey choice (2026-12-31): only when the form sends it, so the
  // campaign edit form never overwrites an existing journey by omission.
  // Sanitized here: known triggers only, capped steps, plain text fields.
  if (formData.get("journey") != null) {
    try {
      const raw = JSON.parse(String(formData.get("journey")));
      const steps = (Array.isArray(raw?.steps) ? raw.steps : []).slice(0, 12)
        .filter((x: any) => ["clicked", "opened", "no_open", "no_reply"].includes(x?.trigger?.on))
        .map((x: any) => ({
          id: String(x.id || `wz-${x.trigger.on}`), name: String(x.name || ""),
          channel: "email", trigger: x.trigger,
          ...(Number(x.delayMinutes) > 0 ? { delayMinutes: Number(x.delayMinutes) } : {}),
          action: "queue", subject: String(x.subject || ""), body: String(x.body || ""),
        }));
      (data as any).journey = { enabled: raw?.enabled === true && steps.length > 0, steps };
      data.followupEnabled = (data as any).journey.enabled;
    } catch { /* malformed journey ignored; campaign saves without it */ }
  }
  // Wave 6: intent buttons + readiness/validation gate. Draft always saves;
  // activation requires the required briefing fields.
  {
    const { missingRequired, validateCampaignNumbers } = await import("@/lib/campaign-readiness");
    const intent = String(formData.get("intent") ?? "keep");
    if (intent === "draft") data.status = "Draft";
    if (intent === "activate") data.status = "Active";
    const errors = validateCampaignNumbers({
      minQualification: data.minQualification,
      companiesPerRun: data.companiesPerRun,
    });
    if (errors.length) { setFlash(errors.join(" "), "error"); return; }
    if (data.status === "Active") {
      const missing = missingRequired(data);
      if (missing.length) {
        setFlash(`لا يمكن تفعيل الحملة — ناقص: ${missing.map((m) => m.label).join("، ")}. حُفظت كمسودة.`, "error");
        data.status = "Draft";
      }
    }
  }
  // Scheduling inheritance (Wave 2): only «مخصص» fields become overrides;
  // «يرث العام» keys are absent so global changes flow through. Legacy
  // columns mirror the effective values for older readers.
  {
    const { getSchedulingConfig } = await import("@/lib/services/settings");
    const { resolveEffectiveScheduling } = await import("@/lib/services/scheduling");
    const overrides: Record<string, unknown> = {};
    const numKeys = ["campaignDailyLimit", "campaignHourlyLimit", "spacingMinutes", "cooldownHours", "bulkBatchSize"];
    for (const k of numKeys) {
      if (formData.get(`sched_${k}_mode`) === "custom") overrides[k] = NUM(formData.get(`sched_${k}`), 0);
    }
    for (const k of ["windowStart", "windowEnd"]) {
      if (formData.get(`sched_${k}_mode`) === "custom") overrides[k] = String(formData.get(`sched_${k}`) ?? "");
    }
    if (formData.get("sched_sendDays_mode") === "custom") {
      const days = formData.getAll("sched_sendDays").map((d) => Number(d)).filter((d) => d >= 0 && d <= 6);
      if (days.length) overrides.sendDays = days;
    }
    {
      const { validateCampaignNumbers } = await import("@/lib/campaign-readiness");
      const eff0 = resolveEffectiveScheduling(await getSchedulingConfig(), overrides);
      const errs = validateCampaignNumbers({
        windowStart: eff0.windowStart, windowEnd: eff0.windowEnd,
        campaignDailyLimit: eff0.campaignDailyLimit, campaignHourlyLimit: eff0.campaignHourlyLimit,
        spacingMinutes: eff0.spacingMinutes, cooldownHours: eff0.cooldownHours, bulkBatchSize: eff0.bulkBatchSize,
      });
      if (errs.length) { setFlash(errs.join(" "), "error"); return; }
    }
    (data as any).schedulingOverrides = overrides;
    const eff = resolveEffectiveScheduling(await getSchedulingConfig(), overrides);
    (data as any).dailyEmailLimit = eff.campaignDailyLimit;
    (data as any).sendWindowStart = eff.windowStart;
    (data as any).sendWindowEnd = eff.windowEnd;
  }
  // Keep the pause stamp consistent with the resulting state: set when newly
  // blocked (preserving an existing "since" time), cleared when fully active.
  const blocked = data.sendingPaused || ["Paused", "Archived", "Draft"].includes(data.status);
  const prev = id ? await prisma.campaign.findUnique({ where: { id }, select: { pausedAt: true, pausedBy: true } }) : null;
  (data as any).pausedAt = blocked ? (prev?.pausedAt ?? new Date()) : null;
  (data as any).pausedBy = blocked ? (prev?.pausedBy ?? (await getSession())?.email ?? null) : null;
  const c = await upsertCampaign(data);
  await logOperation({ tool: "ui.save_campaign", source: "ui", summary: `حفظ حملة: ${c.name}` });
  setFlash(id ? "حُفظت الحملة" : "أُنشئت الحملة");
  revalidatePath("/campaigns");
  redirect(`/campaigns/${c.id}`);
}

/** Flip only the sending switch (status untouched). Switching it off while
 *  Active is a resume transition — upsertCampaign reschedules the queue. */
export async function setSendingPausedAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const paused = formData.get("sendingPaused") === "on";
  const by = (await getSession())?.email;
  const prev = await prisma.campaign.findUnique({ where: { id }, select: { pausedAt: true, pausedBy: true, status: true } });
  await upsertCampaign({
    id,
    sendingPaused: paused,
    pausedAt: paused || prev?.status !== "Active" ? (prev?.pausedAt ?? new Date()) : null,
    pausedBy: paused || prev?.status !== "Active" ? (prev?.pausedBy ?? by ?? null) : null,
  });
  await logOperation({
    tool: "ui.set_sending_paused", source: "ui",
    summary: `${by ?? "مستخدم"} ${paused ? "أوقف إرسال" : "شغّل إرسال"} الحملة (${id})`,
  });
  setFlash(paused ? "أُوقف إرسال الحملة فقط — التتبع والمتابعة مستمران" : "شُغّل إرسال الحملة", "info");
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${id}`);
  revalidatePath("/followups");
}
