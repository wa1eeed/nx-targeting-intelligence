"use server";
import { revalidatePath } from "next/cache";
import { createTask, cancelTask } from "@/lib/services/tasks";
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
