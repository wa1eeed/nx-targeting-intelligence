"use server";
import { revalidatePath } from "next/cache";
import {
  approveEmail,
  sendApprovedEmail,
  createEmailDraft,
  updateEmailDraft,
  addSuppression,
  releaseEmailHold,
  removeSuppression,
  sendTestEmail,
} from "@/lib/services/emails";
import { getSession } from "@/lib/auth";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";
import { prisma } from "@/lib/prisma";
import { isCampaignSendingPaused } from "@/lib/services/journey";
import { selectBulkBatch } from "@/lib/services/campaign-gates";

export async function approveEmailAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await getSession();
  try {
    await approveEmail(id, session?.email ?? "manager", "ui");
  } catch (e) {
    // Send gate: ungenerated template / stopped campaign cannot be approved.
    setFlash(e instanceof Error ? e.message : "تعذّر الاعتماد", "error");
    revalidatePath("/messages");
    return;
  }
  await logOperation({ tool: "ui.approve_email", source: "ui", summary: `اعتماد رسالة ${id}` });
  setFlash("تم اعتماد الرسالة — جاهزة للإرسال");
  revalidatePath("/messages");
}

/** Approve + send a campaign's pending drafts in one controlled batch. Reuses the
 *  full send path, so every message still passes eligibility, suppression, the daily
 *  limit, and duplicate checks. Capped per click (keeps the request fast and the send
 *  rate sane), refuses outright when the campaign is paused (so nothing is half-approved),
 *  and reports exactly what was sent / held / skipped. */
export async function bulkSendCampaignDraftsAction(
  formData: FormData,
): Promise<{ ok: boolean; sent: number; remaining: number; skipped: number; reasons: Record<string, number>; error?: string }> {
  const empty = { sent: 0, remaining: 0, skipped: 0, reasons: {} as Record<string, number> };
  const session = await getSession();
  if (!session) return { ok: false, ...empty, error: "unauthorized" };
  const campaignId = String(formData.get("campaignId") ?? "").trim();
  if (!campaignId) return { ok: false, ...empty, error: "no_campaign" };

  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return { ok: false, ...empty, error: "campaign_not_found" };
  // Don't half-approve a paused campaign — nothing would send. Tell the operator to
  // activate it first.
  if (isCampaignSendingPaused(campaign)) return { ok: false, ...empty, error: "campaign_paused" };

  const CAP = 20; // per click — the campaign daily limit still applies on top
  // Resume/bulk gate: template placeholders (contentGenerated=false) never
  // enter the send batch; they stay drafts awaiting generation + approval.
  const templatesHeld = await prisma.emailMessage.count({
    where: { direction: "Outbound", campaignId, status: { in: ["Draft", "Approved"] }, contentGenerated: false },
  });
  const pending = await prisma.emailMessage.findMany({
    where: { direction: "Outbound", campaignId, status: { in: ["Draft", "Approved"] }, contentGenerated: true },
    orderBy: { createdAt: "asc" },
    select: { id: true, status: true, contentGenerated: true, companyId: true, opportunityId: true, toEmail: true, sendHoldReason: true, holdUntil: true, journeyStepId: true, subject: true },
    take: 200,
  });

  let sent = 0;
  const batch = selectBulkBatch(pending.map((m: any) => ({ ...m, isClosing: /آخر متابعة/.test(m.subject ?? "") })), CAP);
  let skipped = templatesHeld + batch.held.length;
  const reasons: Record<string, number> = templatesHeld ? { content_not_generated: templatesHeld } : {};
  for (const h of batch.held) reasons[h.reason] = (reasons[h.reason] ?? 0) + 1;
  const stopReasons = new Set(["campaign_paused", "campaign_daily_limit_reached", "global_daily_limit_reached", "provider_not_configured", "no_from_address", "outside_send_window"]);
  for (const m of batch.selected) {
    if (sent >= CAP) break;
    if (m.status === "Draft") await approveEmail(m.id, session.email ?? "manager", "ui").catch(() => {});
    const res = await sendApprovedEmail({ id: m.id });
    if (res.ok) {
      sent++;
    } else {
      const reason = (res as any).error ?? "unknown";
      reasons[reason] = (reasons[reason] ?? 0) + 1;
      skipped++;
      if (stopReasons.has(reason)) break; // a global stop — the rest would fail the same way
    }
  }
  const remaining = Math.max(0, pending.length - sent - batch.held.length);
  await logOperation({ tool: "ui.bulk_send", source: "ui", status: "ok", summary: `دفعة إرسال حملة ${campaign.name}: أُرسلت ${sent}، مُتخطّاة ${skipped}` });
  setFlash(sent ? `أُرسلت ${sent} رسالة` : "لم تُرسل أي رسالة — راجِع الأسباب", sent ? "success" : "error");
  revalidatePath("/messages");
  return { ok: true, sent, remaining, skipped, reasons };
}

/** Release a held (closing / overdue-review) draft back to the decision
 *  queue. Never sends: the message returns to Draft awaiting approval. */
export async function releaseHoldAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await getSession();
  if (!session) return;
  try {
    await releaseEmailHold(id, session.email ?? "manager");
    setFlash("حُرّر الحجز — الرسالة مسودة بانتظار قرارك، لم تُرسل");
  } catch (e) {
    setFlash(e instanceof Error ? e.message : "تعذّر تحرير الحجز", "error");
  }
  revalidatePath("/messages");
}

/** Remove an address from the do-not-contact list (undo a false opt-out). */
export async function removeSuppressionAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  const session = await getSession();
  if (!session) return;
  await removeSuppression(email);
  await logOperation({ tool: "ui.remove_suppression", source: "ui", summary: `إزالة ${email} من قائمة المنع` });
  setFlash(`أُزيل ${email} من قائمة المنع`);
  revalidatePath("/messages");
}

export async function sendEmailAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false as const, error: "no_id" };
  const res = await sendApprovedEmail({ id });
  await logOperation({
    tool: "ui.send_email",
    source: "ui",
    status: res.ok ? "ok" : "error",
    summary: res.ok ? `إرسال رسالة ${id}` : `فشل إرسال ${id}: ${(res as any).error}`,
  });
  setFlash(res.ok ? "تم إرسال الرسالة" : `فشل الإرسال: ${(res as any).error ?? "خطأ"}`, res.ok ? "success" : "error");
  revalidatePath("/messages");
  return res;
}

function parseJsonArray(fd: FormData, key: string) {
  const raw = fd.get(key);
  if (!raw) return undefined;
  try {
    const arr = JSON.parse(String(raw));
    return Array.isArray(arr) ? arr : undefined;
  } catch {
    return undefined;
  }
}
const parseMedia = (fd: FormData) => parseJsonArray(fd, "media");
const s = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v || undefined;
};

export async function createDraftAction(formData: FormData) {
  const toEmail = String(formData.get("toEmail") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  if (!toEmail || !subject) return;
  await createEmailDraft(
    {
      toEmail,
      subject,
      body,
      language: s(formData, "language") ?? "ar",
      companyId: s(formData, "companyId") ?? null,
      opportunityId: s(formData, "opportunityId") ?? null,
      campaignId: s(formData, "campaignId") ?? null,
      targetingReason: s(formData, "targetingReason"),
      languageReason: s(formData, "languageReason"),
      companyAnalysis: s(formData, "companyAnalysis"),
      formatRationale: s(formData, "formatRationale"),
      targetingAdvice: s(formData, "targetingAdvice"),
      media: parseMedia(formData),
      attachments: parseJsonArray(formData, "attachments") as any,
      inheritCampaignAssets: s(formData, "campaignId")
        ? formData.get("inheritCampaignAssets") === "on"
        : undefined,
    },
    "ui",
  );
  await logOperation({ tool: "ui.create_draft", source: "ui", summary: `مسودة إلى ${toEmail}` });
  setFlash("تم إنشاء المسودة");
  revalidatePath("/messages");
}

export async function editDraftAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await updateEmailDraft(id, {
    subject: s(formData, "subject"),
    body: String(formData.get("body") ?? ""),
    language: s(formData, "language"),
    targetingReason: s(formData, "targetingReason"),
    languageReason: s(formData, "languageReason"),
    companyAnalysis: s(formData, "companyAnalysis"),
    formatRationale: s(formData, "formatRationale"),
    targetingAdvice: s(formData, "targetingAdvice"),
    media: parseMedia(formData),
    attachments: parseJsonArray(formData, "attachments") as any,
    inheritCampaignAssets: formData.get("inheritCampaignAssets") === "on",
  });
  await logOperation({ tool: "ui.edit_draft", source: "ui", summary: `تعديل مسودة ${id}` });
  setFlash("تم حفظ المسودة");
  revalidatePath("/messages");
}

export async function sendTestEmailAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const to = String(formData.get("toEmail") ?? "").trim();
  if (!id) return { ok: false as const, error: "no_id" };
  const session = await getSession();
  const target = to || session?.email || "";
  if (!target) return { ok: false as const, error: "no_recipient" };
  const res = await sendTestEmail({ id, toEmail: target });
  await logOperation({
    tool: "ui.test_email",
    source: "ui",
    status: res.ok ? "ok" : "error",
    summary: res.ok ? `اختبار رسالة ${id} إلى ${target}` : `فشل اختبار ${id}: ${(res as any).error}`,
  });
  return res;
}

export async function suppressAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  await addSuppression(email, "manual");
  setFlash("أُضيف العنوان إلى قائمة المنع", "info");
  revalidatePath("/messages");
}
