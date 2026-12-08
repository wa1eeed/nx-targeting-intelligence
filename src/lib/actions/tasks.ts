"use server";
import { revalidatePath } from "next/cache";
import { createTask, cancelTask, updateTask, deleteTask } from "@/lib/services/tasks";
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
  revalidatePath("/tasks");
  revalidatePath("/");
}

export async function cancelTaskAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await cancelTask(id);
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
