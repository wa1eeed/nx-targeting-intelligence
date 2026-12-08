"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { upsertOpportunity, deleteOpportunity } from "@/lib/services/opportunities";
import { createTask } from "@/lib/services/tasks";
import { logActivity } from "@/lib/services/activity";
import { logOperation } from "@/lib/services/logger";
import type { TaskType } from "@prisma/client";

const str = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v || undefined;
};
const num = (fd: FormData, k: string) => {
  const v = fd.get(k);
  if (v === null || String(v).trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export async function saveOpportunityAction(formData: FormData) {
  const id = str(formData, "id");
  const companyId = str(formData, "companyId");
  const need = str(formData, "need");
  if (!id && (!companyId || !need)) return;

  const r = await upsertOpportunity({
    id,
    companyId,
    need,
    targetingReason: str(formData, "targetingReason"),
    product: str(formData, "product"),
    outreachStrategy: str(formData, "outreachStrategy"),
    qualificationScore: num(formData, "qualificationScore"),
    confidence: num(formData, "confidence"),
    estimatedValue: num(formData, "estimatedValue") ?? null,
    currency: str(formData, "currency"),
    priority: str(formData, "priority"),
    status: str(formData, "status"),
    nextAction: str(formData, "nextAction"),
    followupAt: str(formData, "followupAt") ?? null,
    outcomeReason: str(formData, "outcomeReason"),
    notes: str(formData, "notes"),
    campaignId: str(formData, "campaignId") ?? null,
  });
  await logOperation({ tool: "ui.save_opportunity", source: "ui", summary: `حفظ فرصة ${r.opportunity.id}` });
  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${r.opportunity.id}`);
  if (r.opportunity.companyId) revalidatePath(`/targeting/${r.opportunity.companyId}`);
}

export async function moveOpportunityStatusAction(id: string, status: string) {
  if (!id || !status) return { ok: false as const };
  const r = await upsertOpportunity({ id, status });
  await logOperation({ tool: "ui.move_opportunity", source: "ui", summary: `نقل فرصة ${id} إلى ${status}` });
  revalidatePath("/opportunities");
  revalidatePath("/opportunities/board");
  if (r.opportunity.companyId) revalidatePath(`/targeting/${r.opportunity.companyId}`);
  return { ok: true as const };
}

export async function logWhatsappContactAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const opp = await prisma.opportunity.findUnique({ where: { id } });
  if (!opp) return;
  // Advance the stage only when still early — never downgrade.
  if (["New", "Qualified"].includes(opp.status)) {
    await upsertOpportunity({ id, status: "Contacted" }, "ui");
  }
  await logActivity({ type: "note", summary: "تم التواصل عبر واتساب", opportunityId: id, companyId: opp.companyId, source: "ui" });
  await logOperation({ tool: "ui.whatsapp_contact", source: "ui", summary: `تواصل واتساب لفرصة ${id}` });
  revalidatePath(`/opportunities/${id}`);
  revalidatePath("/opportunities");
  if (opp.companyId) revalidatePath(`/targeting/${opp.companyId}`);
}

export async function scheduleFollowupAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const days = Number(formData.get("days") ?? 3) || 3;
  if (!id) return;
  const at = new Date(Date.now() + days * 86400000);
  await upsertOpportunity({ id, followupAt: at.toISOString() }, "ui");
  await logActivity({ type: "note", summary: `جُدولت متابعة بعد ${days} أيام (${at.toISOString().slice(0, 10)})`, opportunityId: id, source: "ui" });
  await logOperation({ tool: "ui.schedule_followup", source: "ui", summary: `متابعة لفرصة ${id} بعد ${days} أيام` });
  revalidatePath(`/opportunities/${id}`);
  revalidatePath("/opportunities");
}

export async function startJourneyStepAction(formData: FormData) {
  const opportunityId = String(formData.get("opportunityId") ?? "");
  const stepId = String(formData.get("stepId") ?? "");
  if (!opportunityId || !stepId) return;
  const { runJourneyStep } = await import("@/lib/services/journey");
  const res = await runJourneyStep(opportunityId, stepId);
  await logOperation({
    tool: "ui.run_journey_step",
    source: "ui",
    status: res.ok ? "ok" : "error",
    summary: `تشغيل خطوة مسار لفرصة ${opportunityId}`,
  });
  revalidatePath("/retarget");
  revalidatePath(`/opportunities/${opportunityId}`);
}

export async function parkOpportunityAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const opp = await upsertOpportunity({ id, status: "OnHold" }, "ui");
  await prisma.opportunity.update({ where: { id }, data: { journeyStatus: "stopped" } }).catch(() => {});
  await logActivity({ type: "status_change", summary: "تعليق الفرصة (إيقاف المتابعة)", opportunityId: id, source: "ui" });
  await logOperation({ tool: "ui.park_opportunity", source: "ui", summary: `تعليق فرصة ${id}` });
  revalidatePath("/retarget");
  revalidatePath("/opportunities");
  if (opp.opportunity.companyId) revalidatePath(`/targeting/${opp.opportunity.companyId}`);
}

export async function deleteOpportunityAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const opp = await deleteOpportunity(id);
  await logOperation({ tool: "ui.delete_opportunity", source: "ui", summary: `حذف فرصة ${id}` });
  revalidatePath("/opportunities");
  if (opp?.companyId) revalidatePath(`/targeting/${opp.companyId}`);
  redirect("/opportunities");
}

export async function addOpportunityNoteAction(formData: FormData) {
  const opportunityId = String(formData.get("opportunityId") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!opportunityId || !note) return;
  await logActivity({ type: "note", summary: note, opportunityId, source: "ui" });
  revalidatePath(`/opportunities/${opportunityId}`);
}

export async function addOpportunityTaskAction(formData: FormData) {
  const opportunityId = String(formData.get("opportunityId") ?? "");
  const instructions = String(formData.get("instructions") ?? "").trim();
  if (!opportunityId || !instructions) return;
  const type = (String(formData.get("type") ?? "Followup") || "Followup") as TaskType;
  const task = await createTask({ instructions, type, opportunityId, createdBy: "ui" });
  await logActivity({ type: "task", summary: `أُضيفت مهمة: ${instructions.slice(0, 80)}`, opportunityId, source: "ui" });
  await logOperation({ tool: "ui.add_opportunity_task", source: "ui", summary: `مهمة لفرصة ${opportunityId}`, taskId: task.id });
  revalidatePath(`/opportunities/${opportunityId}`);
  revalidatePath("/tasks");
}
