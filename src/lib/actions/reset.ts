"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { logOperation } from "@/lib/services/logger";
import { RESET_CONFIRM_WORD } from "@/lib/reset-constants";

/**
 * Wipe operational targeting data (companies, opportunities, campaigns,
 * messages + their dependent records). KEEPS settings/business knowledge,
 * the email suppression list, operation logs, and the manager account.
 * Manager-only; requires typing the confirmation word.
 */
export async function resetDataAction(
  formData: FormData,
): Promise<{ ok: boolean; error?: string; deleted?: Record<string, number> }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorized" };

  const confirm = String(formData.get("confirm") ?? "").trim();
  if (confirm !== RESET_CONFIRM_WORD) return { ok: false, error: "confirm_mismatch" };

  // Delete children before parents to respect foreign keys.
  const [emails, tasks, activities, opportunities, contacts, companies, campaigns, briefings] =
    await prisma.$transaction([
      prisma.emailMessage.deleteMany({}),
      prisma.task.deleteMany({}),
      prisma.activity.deleteMany({}),
      prisma.opportunity.deleteMany({}),
      prisma.contact.deleteMany({}),
      prisma.company.deleteMany({}),
      prisma.campaign.deleteMany({}),
      prisma.briefing.deleteMany({}),
    ]);

  const deleted = {
    companies: companies.count,
    opportunities: opportunities.count,
    campaigns: campaigns.count,
    emails: emails.count,
    contacts: contacts.count,
    tasks: tasks.count,
    activities: activities.count,
    briefings: briefings.count,
  };

  await logOperation({
    tool: "ui.reset_data",
    source: "ui",
    summary: `احذف كل البيانات التشغيلية: ${JSON.stringify(deleted)}`,
  });

  for (const p of ["/", "/settings", "/targeting", "/opportunities", "/campaigns", "/messages", "/tasks", "/funnel"]) {
    revalidatePath(p);
  }
  return { ok: true, deleted };
}
