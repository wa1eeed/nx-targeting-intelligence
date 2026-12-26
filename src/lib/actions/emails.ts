"use server";
import { revalidatePath } from "next/cache";
import {
  approveEmail,
  sendApprovedEmail,
  createEmailDraft,
  updateEmailDraft,
  addSuppression,
  releaseEmailHold,
  rejectEmailDraft,
  deferEmailDraft,
  removeSuppression,
  sendTestEmail,
} from "@/lib/services/emails";
import { getSession } from "@/lib/auth";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";
import { prisma } from "@/lib/prisma";
import { isCampaignSendingPaused } from "@/lib/services/journey";
import { selectBulkBatch, selectBulkApprovable, summarizeBulkPreview } from "@/lib/services/campaign-gates";
import { ALL_CAMPAIGNS, NO_CAMPAIGN, ACTIVE_CAMPAIGNS } from "@/lib/queue-default";
import { getEffectiveScheduling } from "@/lib/services/settings";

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

/** Bulk APPROVE ready drafts in the current queue filter — approve only,
 *  this action sends nothing itself. Only generated, non-held drafts enter
 *  (selectBulkApprovable: held/closing/deferred/ungenerated excluded, and
 *  stopped or research-only campaigns approve nothing, so a stopped
 *  campaign stays untouched even under «كل الحملات»). Each approval still
 *  runs approveEmail, so suppression/address/stop gates apply per message.
 *  Approved mail then dispatches under the standing schedule only. */
export async function bulkApproveReadyDraftsAction(
  formData: FormData,
): Promise<{ ok: boolean; approved: number; skipped: number; remaining: number; reasons: Record<string, number>; error?: string }> {
  const empty = { approved: 0, skipped: 0, remaining: 0, reasons: {} as Record<string, number> };
  const session = await getSession();
  if (!session) return { ok: false, ...empty, error: "unauthorized" };
  const scope = String(formData.get("campaignId") ?? "").trim();
  if (!scope) return { ok: false, ...empty, error: "no_campaign" };

  const CAP = 500;
  const where: any = { direction: "Outbound", status: "Draft" };
  if (scope === NO_CAMPAIGN) where.campaignId = null;
  else if (scope === ACTIVE_CAMPAIGNS) where.campaign = { is: { status: "Active", sendingPaused: false } };
  else if (scope !== ALL_CAMPAIGNS) where.campaignId = scope;
  const drafts = await prisma.emailMessage.findMany({
    where,
    orderBy: { createdAt: "asc" },
    select: {
      id: true, status: true, contentGenerated: true, companyId: true, opportunityId: true,
      toEmail: true, sendHoldReason: true, holdUntil: true, subject: true,
      campaign: { select: { status: true, mode: true, name: true, sendingPaused: true } },
    },
    take: CAP + 1,
  });
  const remaining = Math.max(0, drafts.length - CAP);
  const { selected, excluded } = selectBulkApprovable(
    drafts.slice(0, CAP).map((m: any) => ({
      ...m,
      isClosing: /آخر متابعة/.test(m.subject ?? ""),
      campaignStatus: m.campaign?.status ?? null,
      campaignMode: m.campaign?.mode ?? null,
      campaignSendingPaused: m.campaign?.sendingPaused ?? null,
    })),
  );
  const reasons: Record<string, number> = {};
  for (const x of excluded) reasons[x.reason] = (reasons[x.reason] ?? 0) + 1;
  let approved = 0;
  let skipped = excluded.length;
  for (const m of selected) {
    try {
      await approveEmail(m.id, session.email ?? "manager", "ui");
      approved++;
    } catch (e) {
      skipped++;
      const code = (e instanceof Error ? e.message : "unknown").split(":")[0].trim() || "unknown";
      reasons[code] = (reasons[code] ?? 0) + 1;
    }
  }
  await logOperation({
    tool: "ui.bulk_approve", source: "ui", status: "ok",
    summary: `اعتماد جماعي (${scope === ALL_CAMPAIGNS ? "كل الحملات" : scope === NO_CAMPAIGN ? "بدون حملة" : scope}): اعتمدنا ${approved}، تخطينا ${skipped} — اعتماد فقط، الإرسال بالجدولة المعتادة`,
    detail: { scope, approved, skipped, reasons },
  });
  setFlash(
    approved
      ? `اعتمدنا ${approved} رسالة جاهزة، وبتطلع لحالها في وقت الإرسال وضمن الحدود${skipped ? `، وتخطينا ${skipped} (واقفة أو ناقصة أو موقوفة)` : ""}`
      : "ما فيه رسالة جاهزة نعتمدها كلها. الواقفة واللي ناقصها نص ما تنعتمد",
    approved ? "success" : "error",
  );
  revalidatePath("/messages");
  return { ok: true, approved, skipped, remaining, reasons };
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
  if ((campaign as any).mode === "ResearchOnly") return { ok: false, ...empty, error: "campaign_research_only" };

  // Bulk rules from Settings (Wave 2): batch size, approved-only, one per
  // company — all enforced here, daily/hourly caps still apply on top.
  const eff = await getEffectiveScheduling(campaign as any);
  const CAP = eff.bulkBatchSize;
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
  const batch = selectBulkBatch(
    pending.map((m: any) => ({ ...m, isClosing: /آخر متابعة/.test(m.subject ?? "") })),
    CAP, new Date(), { approvedOnly: eff.bulkApprovedOnly, onePerCompany: eff.bulkOnePerCompany },
  );
  let skipped = templatesHeld + batch.held.length;
  const reasons: Record<string, number> = templatesHeld ? { content_not_generated: templatesHeld } : {};
  for (const h of batch.held) reasons[h.reason] = (reasons[h.reason] ?? 0) + 1;
  const stopReasons = new Set(["campaign_paused", "campaign_daily_limit_reached", "global_daily_limit_reached", "provider_not_configured", "no_from_address", "outside_send_window", "outside_send_days", "hourly_limit_reached", "campaign_hourly_limit_reached", "send_spacing", "auto_send_disabled", "health_bounce_stop", "health_complaint_stop"]);
  for (const m of batch.selected) {
    if (sent >= CAP) break;
    if (m.status === "Draft") await approveEmail(m.id, session.email ?? "manager", "ui").catch(() => {});
    const res = await sendApprovedEmail({ id: m.id, automated: true });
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

export async function rejectDraftAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await getSession();
  if (!session) return;
  try {
    await rejectEmailDraft(id, session.email ?? "manager");
    setFlash("رُفضت المسودة وحُذفت من الطابور");
  } catch (e) {
    setFlash(e instanceof Error ? e.message : "تعذّر الرفض", "error");
  }
  revalidatePath("/messages");
}

export async function deferDraftAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await getSession();
  if (!session) return;
  try {
    await deferEmailDraft(id, session.email ?? "manager", 3);
    setFlash("أجلنا الرسالة ٣ أيام. تلقاها في «مجدولة لاحقاً» وتقدر تفك تأجيلها قبل وقتها");
  } catch (e) {
    setFlash(e instanceof Error ? e.message : "تعذّر التأجيل", "error");
  }
  revalidatePath("/messages");
}

/** Bulk preview: exactly who would be approved+sent (≤20) and who is
 *  excluded why — shown before the owner confirms. Sends nothing. */
export async function previewBulkSendAction(campaignId: string) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "unauthorized" };
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return { ok: false as const, error: "campaign_not_found" };
  if (isCampaignSendingPaused(campaign)) return { ok: false as const, error: "campaign_paused" };
  const pending = await prisma.emailMessage.findMany({
    where: { direction: "Outbound", campaignId, status: { in: ["Draft", "Approved"] } },
    orderBy: { createdAt: "asc" },
    select: { id: true, status: true, contentGenerated: true, companyId: true, opportunityId: true, toEmail: true, sendHoldReason: true, holdUntil: true, subject: true, company: { select: { nameAr: true, nameEn: true } } },
    take: 200,
  });
  const eff = await getEffectiveScheduling(campaign as any);
  const summary = summarizeBulkPreview(
    pending.map((m: any) => ({ ...m, isClosing: /آخر متابعة/.test(m.subject ?? "") })),
    eff.bulkBatchSize, new Date(),
    { approvedOnly: eff.bulkApprovedOnly, onePerCompany: eff.bulkOnePerCompany },
  );
  const byId = new Map(pending.map((m: any) => [m.id, m]));
  return {
    ok: true as const,
    campaignName: campaign.name,
    included: summary.includedIds.map((id) => {
      const m: any = byId.get(id);
      return { id, company: m?.company?.nameAr || m?.company?.nameEn || m?.toEmail || id, subject: m?.subject ?? "", status: m?.status ?? "" };
    }),
    excluded: summary.excluded,
    excludedLabels: summary.excludedLabels,
    totalPending: pending.length,
    batchSize: eff.bulkBatchSize,
    approvedOnly: eff.bulkApprovedOnly,
    spacingMinutes: eff.spacingMinutes,
  };
}

/** Remove an address from the do-not-contact list (undo a false opt-out). */
export async function removeSuppressionAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  const session = await getSession();
  if (!session) return;
  await removeSuppression(email);
  await logOperation({ tool: "ui.remove_suppression", source: "ui", summary: `إزالة ${email} من الممنوعين من المراسلة` });
  setFlash(`أُزيل ${email} من الممنوعين من المراسلة`);
  revalidatePath("/messages");
}

export async function sendEmailAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false as const, error: "no_id" };
  const res = await sendApprovedEmail({ id, manual: true });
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

/** Form-action wrapper: React form actions must return void/Promise<void>.
 *  sendEmailAction returns a result object for client callers, so passing it
 *  directly to <form action> fails `next build` type checking (TS2322,
 *  Coolify deploy 2026-12-25). This server action discards the result;
 *  feedback still arrives via flash + revalidation inside sendEmailAction. */
export async function sendEmailFormAction(formData: FormData): Promise<void> {
  await sendEmailAction(formData);
  revalidatePath("/followups");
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
  setFlash("تم احفظ كمسودة — بانتظار مراجعتك، لم تُرسل", "success", { href: `/messages?lane=awaiting&q=${encodeURIComponent(toEmail)}`, label: "فتح المسودة" });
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
  setFlash("أُضيف العنوان إلى الممنوعين من المراسلة", "info");
  revalidatePath("/messages");
  revalidatePath("/inbox");
}
