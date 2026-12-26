"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";
import { previewResume } from "@/lib/services/journey";

/** Resume preview for the confirm dialog — computes, applies nothing. */
export async function previewResumeAction(campaignId: string) {
  const session = await getSession();
  if (!session) return null;
  return previewResume(campaignId).catch(() => null);
}

async function stepAction(
  formData: FormData,
  verb: "release" | "cancel" | "defer",
) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await getSession();
  if (!session) return;
  const action = await prisma.journeyAction.findUnique({ where: { id } });
  if (!action) return;

  if (verb === "release") {
    if (action.status !== "held") return;
    // Back to pending, due now: the worker + eligibility (window/days/caps/
    // spacing/cooldown) decide the actual moment. Release never sends itself.
    await prisma.journeyAction.update({
      where: { id },
      data: { status: "pending", dueAt: new Date(), holdReason: null } as any,
    });
    setFlash("فكينا إيقاف الخطوة، ورجعت لقائمة اللي بيطلع وبتطلع داخل وقت الإرسال والحدود");
  } else if (verb === "cancel") {
    if (!["pending", "held"].includes(action.status)) return;
    await prisma.journeyAction.update({ where: { id }, data: { status: "cancelled" } });
    setFlash("أُلغيت الخطوة المجدولة — ما راح تطلع");
  } else {
    if (action.status !== "pending") return;
    const dueAt = new Date(Math.max(Date.now(), new Date(action.dueAt).getTime()) + 86400000);
    await prisma.journeyAction.update({ where: { id }, data: { dueAt } });
    setFlash("أُجّلت الخطوة يوم — موعدها الجديد بكل اللي بيطلع");
  }
  await logOperation({
    tool: `ui.queue_step_${verb}`, source: "ui",
    summary: `${verb} خطوة مجدولة ${id} (فرصة ${action.opportunityId}) بواسطة ${session.email ?? "manager"}`,
    detail: { actionId: id, opportunityId: action.opportunityId, stepId: action.stepId },
  });
  revalidatePath("/followups");
  revalidatePath("/messages");
}

/** Release a held (>7d overdue) step back into the unified queue. */
export async function releaseHeldStepAction(formData: FormData) {
  return stepAction(formData, "release");
}
/** Cancel a pending/held scheduled step (confirmed in UI). */
export async function cancelStepAction(formData: FormData) {
  return stepAction(formData, "cancel");
}
/** Defer a pending scheduled step by one day. */
export async function deferStepAction(formData: FormData) {
  return stepAction(formData, "defer");
}
