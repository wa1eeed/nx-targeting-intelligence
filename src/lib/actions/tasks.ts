"use server";
import { revalidatePath } from "next/cache";
import { createTask, cancelTask, updateTask, deleteTask, retryTask, recoverStuckTask } from "@/lib/services/tasks";
import { setFlash } from "@/lib/flash";
import { logOperation } from "@/lib/services/logger";
import type { TaskType } from "@prisma/client";

export async function createTaskAction(formData: FormData) {
  const instructions = String(formData.get("instructions") ?? "").trim();
  if (!instructions) return;
  const type = (String(formData.get("type") ?? "Research") || "Research") as TaskType;
  const priority = String(formData.get("priority") ?? "Medium");
  const campaignId = String(formData.get("campaignId") ?? "") || null;

  const task = await createTask({ instructions, type, priority, campaignId, createdBy: "ui" });
  await logOperation({
    tool: "ui.create_task",
    source: "ui",
    summary: `إنشاء مهمة (${type})`,
    taskId: task.id,
  });
  setFlash("أُضيفت المهمة لطابور التنفيذ");
  revalidatePath("/tasks");
  revalidatePath("/");
}

export async function cancelTaskAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await cancelTask(id);
  await logOperation({ tool: "ui.cancel_task", source: "ui", summary: `إلغاء مهمة ${id}`, taskId: id });
  setFlash("أُلغيت المهمة", "info");
  revalidatePath("/tasks");
}

export async function editTaskAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const instructions = String(formData.get("instructions") ?? "").trim();
  if (!id || !instructions) return;
  const type = (String(formData.get("type") ?? "") || undefined) as TaskType | undefined;
  const priority = String(formData.get("priority") ?? "") || undefined;
  await updateTask(id, { instructions, type, priority });
  await logOperation({ tool: "ui.edit_task", source: "ui", summary: `تعديل مهمة ${id}`, taskId: id });
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${id}`);
}

export async function deleteTaskAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await deleteTask(id);
  await logOperation({ tool: "ui.delete_task", source: "ui", summary: `حذف مهمة ${id}` });
  revalidatePath("/tasks");
}

export async function retryTaskAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const r = await retryTask(id);
  await logOperation({ tool: "ui.retry_task", source: "ui", status: r.ok ? "ok" : "error", summary: `إعادة محاولة مهمة ${id}`, taskId: id });
  setFlash(r.ok ? "أُعيدت المهمة للطابور — بينفذها الذكاء الاصطناعي في جولته القادمة" : "لا يمكن إعادة هذه المهمة (ليست فاشلة)", r.ok ? "success" : "error");
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${id}`);
}

export async function recoverStuckTaskAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const r = await recoverStuckTask(id);
  await logOperation({ tool: "ui.recover_task", source: "ui", status: r.ok ? "ok" : "error", summary: `استرداد مهمة عالقة ${id}`, taskId: id });
  setFlash(r.ok ? "استُردت المهمة العالقة وأُعيدت للطابور" : "المهمة ليست عالقة (حجزها ما زال سارياً)", r.ok ? "success" : "error");
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${id}`);
}
