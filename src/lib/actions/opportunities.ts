"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { upsertOpportunity, deleteOpportunity, stopOutreach, resumeOutreach, stopCompanyOutreach, resumeCompanyOutreach, type StopReason, type StopScope } from "@/lib/services/opportunities";
import { createTask } from "@/lib/services/tasks";
import { logActivity } from "@/lib/services/activity";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";
import { getSession } from "@/lib/auth";
import type { TaskType } from "@prisma/client";
import { validateOutcome } from "@/lib/metrics";

function revalidateOutreach(companyId?: string | null) {
  revalidatePath("/opportunities");
  revalidatePath("/messages");
  revalidatePath("/followups");
  if (companyId) revalidatePath(`/targeting/${companyId}`);
}

/** Record a won deal on an opportunity. Value comes in as riyals and is stored as
 *  integer halalas (money standard). Marks the opportunity Won and logs it. */
export async function recordDealAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const valueSar = Number(String(formData.get("valueSar") ?? "0").replace(/,/g, ""));
  const outcomeErr = validateOutcome("Won", { dealValueSar: valueSar });
  if (outcomeErr) { setFlash(outcomeErr, "error"); return; }
  const dealValue = Math.round(valueSar * 100);
  const contractType = String(formData.get("contractType") ?? "one_time");
  const product = String(formData.get("product") ?? "").trim() || undefined;
  const closedStr = String(formData.get("closedAt") ?? "").trim();
  const dealClosedAt = closedStr ? new Date(closedStr) : new Date();
  const by = (await getSession())?.email;

  const opp = await prisma.opportunity.update({
    where: { id },
    data: {
      status: "Won",
      dealValue,
      dealCurrency: "SAR",
      dealContractType: contractType,
      dealProduct: product,
      dealClosedAt,
      nextAction: "تنفيذ الصفقة",
      outcomeReason: "صفقة رابحة",
    },
    select: { companyId: true, need: true },
  });
  await logActivity({ type: "status_change", summary: `صفقة رابحة${dealValue ? ` بقيمة ${(dealValue / 100).toLocaleString("en")} ر.س` : ""}`, opportunityId: id, companyId: opp.companyId, source: "ui" }).catch(() => {});
  await logOperation({ tool: "ui.record_deal", source: "ui", summary: `${by ?? "مستخدم"} سجّل صفقة: ${opp.need}${dealValue ? ` (${(dealValue / 100).toLocaleString("en")} ر.س)` : ""}` }).catch(() => {});
  setFlash("سُجّلت الصفقة", "success");
  revalidatePath(`/opportunities/${id}`);
  revalidatePath("/opportunities");
  revalidatePath("/insights");
  if (opp.companyId) revalidatePath(`/targeting/${opp.companyId}`);
}

/** Mark an opportunity Lost with a structured reason (for win/loss analysis). */
export async function recordLossAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const reason = String(formData.get("reason") ?? "").trim();
  const outcomeErr = validateOutcome("Lost", { reason });
  if (outcomeErr) { setFlash(outcomeErr, "error"); return; }
  const note = String(formData.get("note") ?? "").trim();
  const outcomeReason = note ? `${reason} — ${note}` : reason;
  const by = (await getSession())?.email;

  const opp = await prisma.opportunity.update({
    where: { id },
    data: { status: "Lost", outcomeReason, nextAction: null },
    select: { companyId: true, need: true },
  });
  await logActivity({ type: "status_change", summary: `خاسرة — ${reason}`, opportunityId: id, companyId: opp.companyId, source: "ui" }).catch(() => {});
  await logOperation({ tool: "ui.record_loss", source: "ui", summary: `${by ?? "مستخدم"} سجّل خسارة: ${opp.need} (${reason})` }).catch(() => {});
  setFlash("سُجّلت الخسارة", "info");
  revalidatePath(`/opportunities/${id}`);
  revalidatePath("/opportunities");
  revalidatePath("/insights");
  if (opp.companyId) revalidatePath(`/targeting/${opp.companyId}`);
}

export async function stopOutreachAction(opportunityId: string, reason: StopReason, scope: StopScope) {
  if (!opportunityId) return;
  const by = (await getSession())?.email;
  await stopOutreach({ opportunityId, reason, scope, by });
  const opp = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { companyId: true } });
  setFlash("أُوقف الإرسال", "info");
  revalidatePath(`/opportunities/${opportunityId}`);
  revalidateOutreach(opp?.companyId);
}

export async function resumeOutreachAction(opportunityId: string, scope: StopScope) {
  if (!opportunityId) return;
  const by = (await getSession())?.email;
  await resumeOutreach({ opportunityId, scope, by });
  const opp = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { companyId: true } });
  setFlash("استُؤنف الإرسال", "success");
  revalidatePath(`/opportunities/${opportunityId}`);
  revalidateOutreach(opp?.companyId);
}

export async function stopCompanyOutreachAction(companyId: string, reason: StopReason) {
  if (!companyId) return;
  const by = (await getSession())?.email;
  await stopCompanyOutreach(companyId, reason, by);
  setFlash("أُوقف الإرسال للعميل المحتمل", "info");
  revalidateOutreach(companyId);
}

export async function resumeCompanyOutreachAction(companyId: string) {
  if (!companyId) return;
  const by = (await getSession())?.email;
  await resumeCompanyOutreach(companyId, by);
  setFlash("استُؤنف الإرسال للعميل المحتمل", "success");
  revalidateOutreach(companyId);
}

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
  if (!id && (!companyId || !need)) return { ok: false as const, error: "بيانات ناقصة" };
  try {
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
    outcomeReason: str(formData, "lossReason") ?? str(formData, "outcomeReason"),
    dealValueSar: num(formData, "dealValueSar") ?? null,
    dealContractType: str(formData, "dealContractType"),
    notes: str(formData, "notes"),
    campaignId: str(formData, "campaignId") ?? null,
  });
  await logOperation({ tool: "ui.save_opportunity", source: "ui", summary: `حفظ فرصة ${r.opportunity.id}` });
  setFlash("حُفظت الفرصة");
  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${r.opportunity.id}`);
  if (r.opportunity.companyId) revalidatePath(`/targeting/${r.opportunity.companyId}`);
  return { ok: true as const };
  } catch (e: any) {
    const error = String(e?.message ?? e).replace(/^outcome_capture_required:\s*/, "");
    setFlash(error, "error");
    return { ok: false as const, error };
  }
}

export async function moveOpportunityStatusAction(
  id: string,
  status: string,
  capture?: { dealValueSar?: number; dealContractType?: string; reason?: string; note?: string },
) {
  if (!id || !status) return { ok: false as const, error: "بيانات ناقصة" };
  try {
  const r = await upsertOpportunity({
    id,
    status,
    dealValueSar: capture?.dealValueSar ?? null,
    dealContractType: capture?.dealContractType,
    outcomeReason: capture?.reason ? (capture.note ? `${capture.reason} — ${capture.note}` : capture.reason) : undefined,
    nextAction: status === "Lost" ? undefined : undefined,
  });
  await logOperation({ tool: "ui.move_opportunity", source: "ui", summary: `نقل فرصة ${id} إلى ${status}` });
  setFlash(status === "Won" ? "سُجّلت الصفقة رابحة" : status === "Lost" ? "سُجّلت الخسارة" : "حُدّثت حالة الفرصة");
  revalidatePath("/opportunities");
  revalidatePath("/opportunities/board");
  revalidatePath("/inbox");
  revalidatePath(`/opportunities/${id}`);
  if (r.opportunity.companyId) revalidatePath(`/targeting/${r.opportunity.companyId}`);
  return { ok: true as const };
  } catch (e: any) {
    const error = String(e?.message ?? e).replace(/^outcome_capture_required:\s*/, "");
    setFlash(error, "error");
    return { ok: false as const, error };
  }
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
  setFlash(`جُدولت متابعة بعد ${days} ${days === 1 ? "يوم" : "أيام"} (${at.toISOString().slice(0, 10)})`);
  revalidatePath(`/opportunities/${id}`);
  revalidatePath("/opportunities");
  revalidatePath("/followups");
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
  setFlash(res.ok ? "شُغِّلت خطوة المسار" : "تعذّر تشغيل الخطوة", res.ok ? "success" : "error");
  revalidatePath("/retarget");
  revalidatePath("/followups");
  revalidatePath(`/opportunities/${opportunityId}`);
}

export async function parkOpportunityAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const opp = await upsertOpportunity({ id, status: "OnHold" }, "ui");
  await prisma.opportunity.update({ where: { id }, data: { journeyStatus: "stopped" } }).catch(() => {});
  await logActivity({ type: "status_change", summary: "تعليق الفرصة (إيقاف المتابعة)", opportunityId: id, source: "ui" });
  await logOperation({ tool: "ui.park_opportunity", source: "ui", summary: `تعليق فرصة ${id}` });
  setFlash("عُلِّقت الفرصة وأُوقفت متابعتها", "info");
  revalidatePath("/retarget");
  revalidatePath("/followups");
  revalidatePath("/opportunities");
  if (opp.opportunity.companyId) revalidatePath(`/targeting/${opp.opportunity.companyId}`);
}

/** Undo a suspend (park): back to Contacted, journey active again. */
export async function unparkOpportunityAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const opp = await prisma.opportunity.findUnique({ where: { id }, select: { status: true, companyId: true } });
  if (!opp || opp.status !== "OnHold") { setFlash("الفرصة ليست معلقة", "info"); return; }
  await prisma.opportunity.update({ where: { id }, data: { status: "Contacted", journeyStatus: "active" } });
  await logActivity({ type: "status_change", summary: "أُلغي تعليق الفرصة — عادت للمتابعة", opportunityId: id, source: "ui" }).catch(() => {});
  await logOperation({ tool: "ui.unpark_opportunity", source: "ui", summary: `إلغاء تعليق فرصة ${id}` });
  setFlash("أُلغي التعليق — الفرصة عادت للمتابعة");
  revalidatePath("/followups");
  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${id}`);
  if (opp.companyId) revalidatePath(`/targeting/${opp.companyId}`);
}

// ── Re-targeting ─────────────────────────────────────────────────────────────
// Three concrete ways to re-engage an opportunity, all human-reviewable (no
// silent sending): hand it to the AI to draft, drop in a ready template draft,
// or re-activate the campaign journey so the engine takes over.

function revalidateRetarget(companyId?: string | null) {
  revalidatePath("/followups");
  revalidatePath("/retarget");
  revalidatePath("/opportunities");
  revalidatePath("/tasks");
  if (companyId) revalidatePath(`/targeting/${companyId}`);
}

const RETARGET_TEMPLATE = (companyName: string) =>
  `<p>مرحباً${companyName ? ` ${companyName}` : ""}،</p>
<p>نعود إليكم بخصوص ما سبق وتواصلنا حوله. لا نزال مهتمّين بخدمتكم، ويسعدنا تزويدكم بعرض محدّث يناسب احتياجكم الحالي.</p>
<p>هل يناسبكم اتصال قصير هذا الأسبوع لمناقشة التفاصيل؟</p>`;

/** Re-target by asking the AI to draft a tailored re-engagement email (review queue). */
export async function retargetViaClaudeAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const opp = await prisma.opportunity.findUnique({ where: { id }, include: { company: true } });
  if (!opp) return;
  const name = opp.company?.nameAr || opp.company?.nameEn || "";
  await createTask({
    instructions: `أعد استهداف فرصة «${name || id}»: اكتب رسالة إعادة تفاعل مخصّصة بناءً على سياق العميل المحتمل وآخر تواصل، وجهّزها كمسودة بريد للمراجعة والإرسال.`,
    type: "Followup" as TaskType,
    priority: "High",
    opportunityId: id,
    campaignId: opp.campaignId,
    createdBy: "ui",
  }).catch(() => {});
  await logActivity({ type: "followup", summary: "طلب إعادة استهداف — صياغة بواسطة الذكاء الاصطناعي", opportunityId: id, companyId: opp.companyId, source: "ui" });
  await logOperation({ tool: "ui.retarget_claude", source: "ui", summary: `إعادة استهداف (ذكاء اصطناعي) لفرصة ${id}` });
  setFlash("أُرسلت للذكاء الاصطناعي لصياغة رسالة إعادة استهداف");
  revalidateRetarget(opp.companyId);
}

/** Re-target by creating a ready-template follow-up draft immediately (review queue). */
export async function retargetViaTemplateAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const opp = await prisma.opportunity.findUnique({ where: { id }, include: { company: true } });
  if (!opp) return;
  const name = opp.company?.nameAr || opp.company?.nameEn || "";
  const toEmail = opp.company?.email || opp.company?.salesEmail || opp.company?.procurementEmail || opp.company?.adminEmail || "";
  if (!toEmail) {
    // No confirmed address — hand it to the AI instead of a dead draft.
    await createTask({
      instructions: `إعادة استهداف فرصة «${name || id}»: لا يوجد بريد مؤكّد — ابحث عن بريد مناسب ثم جهّز مسودة متابعة.`,
      type: "Followup" as TaskType,
      priority: "High",
      opportunityId: id,
      campaignId: opp.campaignId,
      createdBy: "ui",
    }).catch(() => {});
    await logActivity({ type: "followup", summary: "إعادة استهداف — لا بريد مؤكّد، أُحيلت للذكاء الاصطناعي", opportunityId: id, companyId: opp.companyId, source: "ui" });
    setFlash("لا بريد مؤكّد لهالعميل المحتمل — أُحيلت المهمة للذكاء الاصطناعي", "info");
    revalidateRetarget(opp.companyId);
    return;
  }
  const { createEmailDraft } = await import("@/lib/services/emails");
  await createEmailDraft(
    {
      toEmail,
      subject: `متابعة بخصوص ${opp.need || name}`.trim(),
      body: RETARGET_TEMPLATE(name),
      language: "ar",
      companyId: opp.companyId,
      opportunityId: id,
      campaignId: opp.campaignId,
      inheritCampaignAssets: true,
      targetingReason: "إعادة استهداف — قالب متابعة جاهز",
    },
    "ui" as any,
  ).catch(() => {});
  await logActivity({ type: "email", summary: "إعادة استهداف — مسودة متابعة جاهزة للمراجعة", opportunityId: id, companyId: opp.companyId, source: "ui" });
  await logOperation({ tool: "ui.retarget_template", source: "ui", summary: `إعادة استهداف (قالب) لفرصة ${id}` });
  setFlash("أُنشئت مسودة متابعة جاهزة — راجعها في الرسائل");
  revalidateRetarget(opp.companyId);
}

/** Re-target by re-activating the campaign journey so the engine takes over. */
export async function retargetViaJourneyAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const opp = await prisma.opportunity.findUnique({ where: { id }, include: { company: true, campaign: true } });
  if (!opp) return;
  const { parseJourney } = await import("@/lib/services/journey");
  const journey = parseJourney(opp.campaign?.journey);
  if (!journey.enabled || !journey.steps?.length) {
    await logActivity({ type: "note", summary: "تعذّر الإدراج في المسار — لا مسار مفعّل لحملة هذه الفرصة", opportunityId: id, companyId: opp.companyId, source: "ui" });
    setFlash("لا مسار مفعّل لحملة هذه الفرصة", "error");
    revalidateRetarget(opp.companyId);
    return;
  }
  await prisma.opportunity.update({ where: { id }, data: { journeyStatus: "active", status: opp.status === "OnHold" ? "Contacted" : opp.status } }).catch(() => {});
  await logActivity({ type: "followup", summary: `إعادة استهداف — أُدرجت في مسار «${opp.campaign?.name ?? ""}»`, opportunityId: id, companyId: opp.companyId, source: "ui" });
  await logOperation({ tool: "ui.retarget_journey", source: "ui", summary: `إعادة استهداف (مسار) لفرصة ${id}` });
  setFlash(`أُدرجت الفرصة في مسار «${opp.campaign?.name ?? ""}» — المحرّك سيتولّى الإرسال`);
  revalidateRetarget(opp.companyId);
}

/** Fast bulk: queue AI re-engagement drafts. Wave 5: the server itself
 *  excludes recent-contact (<3d awaiting) and journey-due opportunities —
 *  the confirm dialog's count/exclusions are enforced, not just displayed. */
export async function retargetAllViaClaudeAction(formData: FormData) {
  const ids = String(formData.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50);
  if (!ids.length) return;
  const [{ outreachTiming }, { getJourneyDue }] = await Promise.all([
    import("@/lib/outreach"),
    import("@/lib/services/journey"),
  ]);
  const journeyDueIds = new Set((await getJourneyDue().catch(() => [])).map((d: any) => d.opportunityId));
  const all = await prisma.opportunity.findMany({
    where: { id: { in: ids } },
    include: { company: true, emails: { select: { status: true, direction: true, sentAt: true, createdAt: true } } },
  });
  const opps = all.filter((o: any) => {
    // Replied customers never get retarget drafts (owner 2027-01-01).
    if (o.status === "Replied" || o.journeyStatus === "stopped") return false;
    if (journeyDueIds.has(o.id)) return false;
    const t = outreachTiming(o.emails);
    const recent = t.awaitingReply && t.daysSince !== null && t.daysSince < 3 && !(o.followupAt && new Date(o.followupAt) <= new Date());
    return !recent;
  });
  const excluded = all.length - opps.length;
  for (const opp of opps) {
    const name = opp.company?.nameAr || opp.company?.nameEn || opp.id;
    await createTask({
      instructions: `أعد استهداف فرصة «${name}»: اكتب رسالة إعادة تفاعل مخصّصة وجهّزها كمسودة بريد للمراجعة.`,
      type: "Followup" as TaskType,
      priority: "High",
      opportunityId: opp.id,
      campaignId: opp.campaignId,
      createdBy: "ui",
    }).catch(() => {});
    await logActivity({ type: "followup", summary: "إعادة استهداف جماعي — صياغة بواسطة الذكاء الاصطناعي", opportunityId: opp.id, companyId: opp.companyId, source: "ui" }).catch(() => {});
  }
  await logOperation({ tool: "ui.retarget_bulk", source: "ui", summary: `إعادة استهداف جماعي لـ ${opps.length} فرصة (استُبعدت ${excluded} حديثة/مسار مستحق)` });
  setFlash(`أُطلقت إعادة الاستهداف لـ ${opps.length} فرصة عبر الذكاء الاصطناعي${excluded ? ` — واستُبعدت ${excluded} (تواصل حديث أو خطوة مسار مستحقة)` : ""}`);
  revalidateRetarget();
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
