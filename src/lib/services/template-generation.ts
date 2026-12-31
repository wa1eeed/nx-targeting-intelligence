import { prisma } from "@/lib/prisma";
import { generationAtFor, isGenerationDue } from "@/lib/countdown";
import { evaluateProofreading } from "@/lib/proofreading";
import { createTask } from "./tasks";
import { approveEmail } from "./emails";
import { getSettings } from "./settings";
import { logOperation } from "./logger";

/**
 * Template content generation scheduling (owner 2026-12-31): an unwritten
 * template («ما انكتبت للحين») gets its personalized content generated
 * GENERATION_LEAD_HOURS before its step due date — a real moment, shown
 * as a countdown on the card. At that moment the dispatcher either
 * generates via the configured AI provider (proofreading gate, then the
 * message moves to approval/outgoing) or, with no provider connected,
 * creates a visible task for the MCP executor and the card says so.
 */
export { generationAtFor, isGenerationDue };

export type TemplateDueInput = {
  holdUntil?: Date | string | null;
  journeyActionDueAt?: Date | string | null;
  createdAt?: Date | string | null;
};

/** Step due date: explicit hold/due first, then the pending journey
 *  action, else the template is already due for generation. */
export function templateDueAt(m: TemplateDueInput, now = new Date()): Date {
  const raw = m.holdUntil ?? m.journeyActionDueAt ?? null;
  const due = raw ? new Date(raw) : null;
  return due && !Number.isNaN(due.getTime()) ? due : now;
}

export async function runDueTemplateGeneration(now = new Date()): Promise<{
  generated: number; tasksCreated: number; waiting: number;
}> {
  const templates = await prisma.emailMessage.findMany({
    where: {
      direction: "Outbound", status: { in: ["Draft", "Approved"] },
      contentGenerated: false,
      campaign: { status: "Active", sendingPaused: false, mode: { not: "ResearchOnly" } },
    },
    orderBy: { createdAt: "asc" }, take: 20,
    include: {
      campaign: { select: { id: true, name: true, mode: true, product: true, objective: true, targetDescription: true } },
      company: { select: { nameAr: true, nameEn: true, activity: true, city: true } },
      opportunity: { select: { id: true, journeyStatus: true, need: true } },
    },
  }).catch(() => [] as any[]);
  let generated = 0, tasksCreated = 0, waiting = 0;
  for (const m of templates as any[]) {
    if (m.opportunity && m.opportunity.journeyStatus !== "active") continue;
    const action = m.opportunityId && m.journeyStepId
      ? await prisma.journeyAction.findFirst({
          where: { opportunityId: m.opportunityId, stepId: m.journeyStepId, status: "pending" },
          select: { dueAt: true },
        }).catch(() => null)
      : null;
    const dueAt = templateDueAt({ holdUntil: m.holdUntil, journeyActionDueAt: action?.dueAt }, now);
    if (!isGenerationDue(dueAt, now)) { waiting++; continue; }

    const settings: any = await getSettings().catch(() => ({}));
    const cp = (settings.companyProfile ?? {}) as Record<string, string>;
    const { generateWizardMessage } = await import("./ai-access");
    const r = await generateWizardMessage({
      product: m.campaign?.product || "خدمتنا",
      targetDescription: m.campaign?.targetDescription || m.opportunity?.need || "",
      objective: m.campaign?.objective || "",
      companyName: cp.legalName ?? "",
    }).catch(() => ({ ok: false, message: "تعذر التوليد" } as any));

    const proof = r.ok && r.subject && r.body
      ? evaluateProofreading({ subject: r.subject, body: r.body }) : null;
    if (r.ok && r.subject && r.body && proof?.ok) {
      await prisma.emailMessage.update({
        where: { id: m.id },
        data: { subject: r.subject, body: r.body, contentGenerated: true, status: "Draft" } as any,
      });
      // RestrictedAutoSend campaigns: generated content joins outgoing;
      // otherwise it waits in «تحتاج قرارك» for owner approval.
      if (m.campaign?.mode === "RestrictedAutoSend") {
        await approveEmail(m.id, "template-generation", "system" as any).catch(() => {});
      }
      generated++;
      await logOperation({
        tool: "template.generate", status: "ok",
        summary: `تولد محتوى قالب ${m.journeyStepId ?? ""} لـ ${m.toEmail} قبل موعده ومر ببوابة التدقيق`,
      }).catch(() => {});
      continue;
    }

    // No provider / generation failed / proofreading blocked: visible task
    // for the MCP executor, created once per template, honestly labelled.
    const marker = `template-generation:${m.id}`;
    const existing = await prisma.task.findFirst({
      where: { instructions: { contains: marker }, status: { in: ["Pending", "Running"] } },
      select: { id: true },
    }).catch(() => null);
    if (!existing) {
      await createTask({
        instructions: `[${marker}] اكتب محتوى رسالة المتابعة (${m.journeyStepId ?? "خطوة"}) للعميل المحتمل ${m.company?.nameAr || m.company?.nameEn || m.toEmail} قبل موعدها، بصيغة: مشكلته أولاً ثم الحل ثم سؤال سهل، ومررها ببوابة التدقيق اللغوي، ثم حدّث المسودة ${m.id}. ما فيه مزود ذكاء مربوط داخل المنصة أو تعذر التوليد: ${r.message ?? ""}`,
        type: "Followup", priority: "High",
        campaignId: m.campaignId, opportunityId: m.opportunityId,
        createdBy: "system",
      }).catch(() => {});
      tasksCreated++;
    }
  }
  return { generated, tasksCreated, waiting };
}
