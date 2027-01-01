import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { humanReplyWhere } from "@/lib/reply-classify";
import { createEmailDraft, approveEmail, sendApprovedEmail } from "./emails";
import { createTask } from "./tasks";
import { logActivity } from "./activity";
import { logOperation } from "./logger";
import { evaluateStepSequencing, planResumeReschedule, isWithinSendWindow, nextSendWindowStart, isFollowupEnabled, isClosingAutoDispatchEligible, journeyStopHoldReason } from "./campaign-gates";
import { getSchedulingConfig, getEffectiveScheduling } from "./settings";
import { isAutoDispatchEligible, journeyCapReached } from "./scheduling";
import { abAssign } from "@/lib/growth";
import { buildWhatsappDraft } from "./whatsapp";
import { NOT_TEST_EMAIL, NOT_TEST_OPPORTUNITY } from "./test-data";

/**
 * Event-driven marketing journey engine.
 *
 * A campaign's `journey` JSON defines ordered follow-up steps. Each step has a
 * trigger and an action:
 *   - trigger.on: "clicked" | "opened"  → fired immediately by the Resend
 *     webhook (applyDeliveryEvent) when that event lands.
 *   - trigger.on: "no_open" | "no_reply" (+ afterDays) → time-based; computed by
 *     getJourneyDue() and executed by the internal journey worker every minute
 *     (24/7, inside the campaign send window / daily limits at send time).
 *     Claude's runs do research/drafting; this engine is internal.
 *   - action "auto_send": the platform drafts → approves (system) → sends the
 *     step immediately, but ONLY when the campaign is RestrictedAutoSend and not
 *     paused; otherwise it degrades to "queue".
 *   - action "queue": a draft + a system Task are created for human/Claude review.
 *
 * A step is considered "fired" for an opportunity once any EmailMessage exists
 * with that opportunityId + journeyStepId, so steps never double-fire.
 */

export type { JourneyTriggerOn, JourneyChannel, JourneyStep, Journey } from "./journey-types";
import type { JourneyTriggerOn, JourneyChannel, JourneyStep, Journey } from "./journey-types";
import { JOURNEY_CHANNEL_LABEL } from "./journey-types";
export { JOURNEY_CHANNEL_LABEL };

const VALID_TRIGGERS: JourneyTriggerOn[] = ["clicked", "opened", "no_open", "no_reply"];

/** Normalize one raw step so every consumer gets a valid trigger + action, even if the
 *  journey JSON came from MCP, a seed, or a legacy shape missing fields. */
function normalizeStep(s: any): JourneyStep {
  const on: JourneyTriggerOn = VALID_TRIGGERS.includes(s?.trigger?.on) ? s.trigger.on : "clicked";
  return {
    ...s,
    id: s?.id ?? Math.random().toString(36).slice(2, 9),
    trigger: { on, ...(s?.trigger?.afterDays != null ? { afterDays: Number(s.trigger.afterDays) || 3 } : {}) },
    action: s?.action === "auto_send" ? "auto_send" : "queue",
    channel: ["call", "whatsapp", "linkedin"].includes(s?.channel) ? s.channel : "email",
    abTest: s?.abTest && typeof s.abTest === "object" ? {
      enabled: !!s.abTest.enabled,
      splitPercentB: Math.max(0, Math.min(100, Number(s.abTest.splitPercentB) || 50)),
      subjectB: typeof s.abTest.subjectB === "string" ? s.abTest.subjectB : "",
      bodyB: typeof s.abTest.bodyB === "string" ? s.abTest.bodyB : "",
    } : undefined,
  } as JourneyStep;
}

export function parseJourney(raw: unknown): Journey {
  if (raw && typeof raw === "object" && Array.isArray((raw as any).steps)) {
    return { enabled: !!(raw as any).enabled, steps: ((raw as any).steps as any[]).map(normalizeStep) };
  }
  return { enabled: false, steps: [] };
}

export const JOURNEY_TRIGGER_LABEL: Record<JourneyTriggerOn, string> = {
  clicked: "عند النقر على رابط",
  opened: "عند فتح الرسالة",
  no_open: "إذا لم تُفتح بعد N أيام",
  no_reply: "إذا لم يُرد بعد N أيام",
};

function companyEmail(company: {
  email?: string | null;
  salesEmail?: string | null;
  procurementEmail?: string | null;
  adminEmail?: string | null;
} | null): string {
  if (!company) return "";
  return company.email || company.salesEmail || company.procurementEmail || company.adminEmail || "";
}

/** Has this journey step already produced an email for this opportunity? */
async function stepFired(opportunityId: string, stepId: string): Promise<boolean> {
  const n = await prisma.emailMessage.count({ where: { opportunityId, journeyStepId: stepId } });
  if (n > 0) return true;
  // Non-email steps leave an activity marker instead of a message.
  const acts = await prisma.activity.findMany({
    where: { opportunityId, type: "followup" }, select: { meta: true }, take: 200,
  }).catch(() => []);
  if (acts.some((a: any) => a?.meta?.journeyStepId === stepId)) return true;
  const task = await prisma.journeyTask.findUnique({
    where: { dedupeKey: `journey-step:${opportunityId}:${stepId}` }, select: { id: true },
  }).catch(() => null);
  if (task) return true;
  const wa = await prisma.whatsAppMessage.count({
    where: { opportunityId, stepId, direction: "outbound", status: { in: ["sent", "delivered", "read"] } },
  }).catch(() => 0);
  return wa > 0;
}

/** Stop EVERY active journey of a company (2026-12-29): one human reply from
 *  any contact stops automated chasing of the whole company, not just that
 *  opportunity. Returns how many opportunities were stopped. */
export async function stopCompanyJourneys(companyId: string | null | undefined, reason: string): Promise<number> {
  if (!companyId) return 0;
  const opps = await prisma.opportunity.findMany({
    where: { companyId, journeyStatus: "active" }, select: { id: true },
  }).catch(() => []);
  for (const o of opps) await stopJourney(o.id, reason).catch(() => {});
  return opps.length;
}

/** Is a delayed action for this step already scheduled and still pending? */
async function hasPendingAction(opportunityId: string, stepId: string): Promise<boolean> {
  const n = await prisma.journeyAction.count({ where: { opportunityId, stepId, status: "pending" } });
  return n > 0;
}

/** Stop an opportunity's journey (reply / bounce / complaint / won / lost). */
export async function stopJourney(opportunityId: string | null | undefined, reason: string) {
  if (!opportunityId) return;
  await prisma.opportunity
    .update({ where: { id: opportunityId }, data: { journeyStatus: "stopped" } })
    .catch(() => {});
  // Cancel every follow-up still scheduled for this opportunity — the journey existed
  // only to chase a reply; once the customer answered (or we stopped), the queued
  // automated messages must not go out.
  // Also hold pending drafts/approved for this opportunity (reply etc. must
  // not leave a closing draft sendable manually or via bulk).
  await prisma.emailMessage.updateMany({
    where: { opportunityId, direction: "Outbound", status: { in: ["Draft", "Approved"] } },
    data: { status: "Draft", approvedAt: null, approvedBy: null, sendHoldReason: journeyStopHoldReason(reason), holdUntil: null } as any,
  }).catch(() => ({ count: 0 }));
  const cancelled = await prisma.journeyAction
    .updateMany({ where: { opportunityId, status: "pending" }, data: { status: "cancelled" } })
    .catch(() => ({ count: 0 }));
  // Unified stop: pending channel tasks (call/WhatsApp/LinkedIn) cancel too.
  const { cancelChannelTasksFor } = await import("./channel-tasks");
  await cancelChannelTasksFor({ opportunityId, reason }).catch(() => 0);
  await logActivity({
    type: "followup",
    summary: `توقّف مسار التسويق: ${reason}${cancelled.count ? ` — أُلغيت ${cancelled.count} رسالة مجدولة` : ""}`,
    opportunityId,
    source: "system",
  }).catch(() => {});
}

type OppWithRels = {
  id: string;
  companyId: string;
  campaignId: string | null;
  journeyStatus: string;
  status: string;
  need?: string;
  company: any;
  campaign: any;
};

/** Execute a single journey step for an opportunity. */
async function executeStep(opp: OppWithRels, step: JourneyStep): Promise<void> {
  if (await stepFired(opp.id, step.id)) return;

  const toEmail = companyEmail(opp.company);
  const campaign = opp.campaign;
  const cfg = await getSchedulingConfig();
  // Journey lifetime/count caps (Settings): stop firing steps for a client
  // who already received the maximum, or whose journey outlived its window.
  const sentRows = await prisma.emailMessage.findMany({
    where: { opportunityId: opp.id, direction: "Outbound", sentAt: { not: null }, status: { in: ["Sent", "Delivered", "Opened", "Clicked"] } },
    orderBy: { sentAt: "asc" }, select: { sentAt: true },
  });
  if (journeyCapReached({ sentToClient: sentRows.length, firstSentAt: sentRows[0]?.sentAt, eff: cfg })) {
    await prisma.opportunity.update({ where: { id: opp.id }, data: { journeyStatus: "done" } }).catch(() => {});
    return;
  }
  const companyName = opp.company?.nameAr || opp.company?.nameEn || "";
  // Multichannel step: one owner task with a ready script/draft. Nothing is
  // sent on call/WhatsApp/LinkedIn by the platform — the owner acts.
  // WhatsApp exception (owner 2026-12-29): ONLY when WhatsApp settings
  // enable a provider (Meta Cloud API primary / 360dialog alternative),
  // the contact has explicit opt-in, and template/window rules pass does
  // the step send via provider; any refusal falls back to the manual task
  // with ready text + wa.me link. Default settings = manual, always.
  if (step.channel && step.channel !== "email") {
    const phone = opp.company?.whatsapp || opp.company?.mobile || opp.company?.phone || "";
    if (step.channel === "whatsapp" && phone) {
      const draftText = step.body?.trim() ? step.body.trim() : buildWhatsappDraft({ emails: [], company: opp.company, need: opp.need }).text;
      const { sendWhatsAppMessage } = await import("./whatsapp-provider");
      const sent = await sendWhatsAppMessage({
        phone, body: draftText,
        templateName: step.whatsappTemplateName, templateLanguage: step.whatsappTemplateLanguage,
        companyId: opp.companyId, opportunityId: opp.id, campaignId: opp.campaignId, stepId: step.id,
      }).catch(() => ({ ok: false as const, error: "whatsapp_send_error", fallback: "manual" as const }));
      if (sent.ok) {
        await logActivity({ type: "followup",
          summary: `خطوة واتساب أُرسلت عبر المزود (${(sent as any).provider}): ${step.name || step.id}`,
          opportunityId: opp.id, companyId: opp.companyId, source: "system",
          meta: { journeyStepId: step.id, channel: "whatsapp", providerMessageId: (sent as any).providerMessageId ?? null } }).catch(() => {});
        return;
      }
      // fall through to the manual task below — the step is never lost
    }
    let instructions: string;
    if (step.channel === "whatsapp") {
      const draft = step.body?.trim() ? { text: step.body.trim() } : buildWhatsappDraft({ emails: [], company: opp.company, need: opp.need });
      instructions = phone
        ? `واتساب لـ ${companyName} (${phone}) — راجِع وارسِل بنفسك، ما نرسل تلقائياً:\n${draft.text}`
        : `خطوة واتساب لـ ${companyName} لكن ما فيه رقم واتساب موثق — اتصل بهم أو وثّق الرقم أولاً، لا ترسل لرقم غير مؤكد.`;
    } else if (step.channel === "call") {
      instructions = `اتصل بـ ${companyName}${phone ? ` (${phone})` : " — الرقم غير موثق، وثّقه قبل الاتصال"}. ${step.body?.trim() || "اسأل وش لفت نظرهم واعرض مكالمة عرض قصيرة."}`;
    } else {
      instructions = `تواصل LinkedIn مع صانع قرار في ${companyName}. ${step.body?.trim() || "اذكر نشاطهم أو توسعهم، بدون بيع مباشر."}`;
    }
    const { createChannelTask } = await import("./channel-tasks");
    await createChannelTask({
      channel: step.channel,
      title: `خطوة ${JOURNEY_CHANNEL_LABEL[step.channel]}: ${step.name || step.id} — ${companyName}`,
      instructions, dueAt: new Date(),
      companyId: opp.companyId, opportunityId: opp.id, campaignId: opp.campaignId, stepId: step.id,
      dedupeKey: `journey-step:${opp.id}:${step.id}`,
    }).catch(() => null);
    await prisma.opportunity.update({ where: { id: opp.id }, data: { followupAt: new Date() } }).catch(() => {});
    await logActivity({ type: "followup",
      summary: `خطوة ${JOURNEY_CHANNEL_LABEL[step.channel]} جاهزة كمهمة: ${step.name || step.id}`,
      opportunityId: opp.id, companyId: opp.companyId, source: "system",
      meta: { journeyStepId: step.id, channel: step.channel } }).catch(() => {});
    return;
  }
  // A/B: off by default; deterministic per opportunity+step; B swaps copy.
  const abVariant = step.abTest?.enabled ? abAssign(`${opp.id}:${step.id}`, step.abTest.splitPercentB ?? 50) : null;
  const subject = (abVariant === "B" && step.abTest?.subjectB?.trim() ? step.abTest.subjectB.trim()
    : step.subject?.trim()) || `متابعة — ${companyName}`.trim();
  const body = (abVariant === "B" && step.abTest?.bodyB?.trim() ? step.abTest.bodyB.trim() : step.body?.trim()) || "";
  const isClosingStep = step.trigger.on === "no_reply";
  // Full automation (owner 2026-12-26): the closing step auto-sends at its
  // due moment in a RestrictedAutoSend campaign even if the step was
  // configured "queue" — owner approval of the journey covers its last step.
  // Reply/bounce/unsubscribe already stop the journey before this runs.
  const canAutoSend =
    cfg.masterAutoSend &&
    (step.action === "auto_send" || isClosingStep) && campaign?.mode === "RestrictedAutoSend" && !isCampaignSendingPaused(campaign) && !!toEmail;

  // Always create the draft (linked to the step so it won't re-fire).
  const draft = await createEmailDraft(
    {
      toEmail: toEmail || "unknown@invalid.local",
      subject,
      body,
      language: "ar",
      companyId: opp.companyId,
      opportunityId: opp.id,
      campaignId: opp.campaignId,
      journeyStepId: step.id,
      abVariant,
      inheritCampaignAssets: step.inheritAssets ?? true,
      targetingReason: `خطوة مسار تسويق (${JOURNEY_TRIGGER_LABEL[step.trigger.on]})`,
    },
    "system" as any,
  );

  if (isClosingStep && !canAutoSend) {
    // Not auto-sendable (ManualApproval / master switch off / no address):
    // sequencing already waited afterDays, so stamp holdUntil=now — due
    // immediately as a decision item, no second wait. Pre-written closings
    // sit in «مجدولة لاحقاً» until their due date, then dispatchDueClosings
    // auto-sends them under the same gate.
    await prisma.emailMessage.update({ where: { id: draft.id },
      data: { sendHoldReason: "closing_held", holdUntil: new Date() } as any }).catch(() => {});
  }
  if (canAutoSend) {
    try {
      await approveEmail(draft.id, "journey", "system");
      const res = await sendApprovedEmail({ id: draft.id, automated: true });
      await logActivity({
        type: "email",
        summary: res.ok
          ? `إرسال آلي عبر المسار: ${subject}`
          : `تعذّر الإرسال الآلي للمسار (${(res as any).error}) — المسودة في الطابور`,
        opportunityId: opp.id,
        companyId: opp.companyId,
        source: "system",
      }).catch(() => {});
      await logOperation({
        tool: "journey.auto_send",
        source: "system",
        status: res.ok ? "ok" : "error",
        summary: `مسار ${campaign?.name ?? ""}: خطوة ${step.name || step.id} → ${toEmail}`,
      }).catch(() => {});
      return;
    } catch {
      // fall through to queue a task for review
    }
  }

  // Queue path (explicit, degraded auto-send, or send failure): leave the draft
  // and create a system task + mark the opportunity due so it surfaces as work.
  await createTask({
    instructions: `راجِع وأرسِل خطوة المسار «${step.name || step.id}» للفرصة (${opp.company?.nameAr || opp.company?.nameEn || opp.id}). الموضوع: ${subject}`,
    type: "Followup",
    priority: "High",
    campaignId: opp.campaignId,
    opportunityId: opp.id,
    createdBy: "system",
  }).catch(() => {});
  await prisma.opportunity.update({ where: { id: opp.id }, data: { followupAt: new Date() } }).catch(() => {});
  await logActivity({
    type: "followup",
    summary: `خطوة مسار جاهزة للمراجعة: ${subject}`,
    opportunityId: opp.id,
    companyId: opp.companyId,
    source: "system",
  }).catch(() => {});
}

/**
 * Called by applyDeliveryEvent when an open/click lands. Fires any journey step
 * whose immediate trigger matches and that hasn't fired for this opportunity.
 */
export async function evaluateEventTrigger(opts: {
  opportunityId: string | null | undefined;
  eventType: "opened" | "clicked";
}): Promise<void> {
  if (!opts.opportunityId) return;
  const opp = await prisma.opportunity.findUnique({
    where: { id: opts.opportunityId },
    include: { company: true, campaign: true },
  });
  if (!opp || opp.journeyStatus !== "active" || !opp.campaign) return;
  // Owner rule 2026-12-26 (supersedes 2026-12-24): stopping a campaign
  // stops EVERYTHING campaign-related — no draft preparation, no journey
  // step scheduling, no search. Open/click TRACKING of already-sent mail
  // still records (measurement), but no step is prepared while stopped.
  // On resume, rescheduleOnResume re-derives event steps from the recorded
  // opens/clicks and schedules them from the resume moment.
  if (isCampaignSendingPaused(opp.campaign)) return;
  if ((opp.campaign as any).mode === "ResearchOnly") return;
  if (["Won", "Lost"].includes(opp.status)) return;
  const journey = parseJourney(opp.campaign.journey);
  // followupEnabled is enforced: switch off = no follow-up steps fire.
  if (!isFollowupEnabled(opp.campaign, journey.enabled) || !journey.steps?.length) return;

  const matches = journey.steps.filter((s) => s.trigger?.on === opts.eventType);
  for (const step of matches) {
    if (await stepFired(opp.id, step.id)) continue;
    const delay = Math.max(0, Number(step.delayMinutes) || 0);
    if (delay > 0) {
      // Schedule it; the worker will send at the due time.
      if (await hasPendingAction(opp.id, step.id)) continue;
      await prisma.journeyAction.create({
        data: {
          opportunityId: opp.id,
          campaignId: opp.campaignId,
          stepId: step.id,
          dueAt: new Date(Date.now() + delay * 60000),
          triggeredBy: opts.eventType,
        },
      });
      await logActivity({
        type: "followup",
        summary: `جُدولت خطوة مسار «${step.name || step.id}» بعد ${delay} دقيقة من ${opts.eventType === "opened" ? "الفتح" : "النقر"}`,
        opportunityId: opp.id,
        source: "system",
      }).catch(() => {});
    } else {
      await executeStep(opp as any, step);
    }
  }
}

/**
 * Run all due journey work — called every minute by the internal scheduler
 * (worker → /api/cron/journey). Processes delayed scheduled actions and
 * time-trigger (no_open/no_reply) steps that have come due. Idempotent: the
 * stepFired guard inside executeStep prevents any double send.
 */
/** Scheduler heartbeat: throttled OperationLog row the live-status panel
 *  reads to prove the minute worker is alive (stale > 5 min = blocker). */
export async function recordSchedulerHeartbeat(): Promise<void> {
  const last = await prisma.operationLog.findFirst({
    where: { tool: "scheduler.heartbeat" }, orderBy: { createdAt: "desc" }, select: { createdAt: true },
  }).catch(() => null);
  if (last && Date.now() - new Date(last.createdAt).getTime() < 4 * 60000) return;
  await logOperation({ tool: "scheduler.heartbeat", source: "system", summary: "نبضة المجدول الداخلي" }).catch(() => {});
}

export async function getSchedulerHeartbeat(): Promise<Date | null> {
  const last = await prisma.operationLog.findFirst({
    where: { tool: "scheduler.heartbeat" }, orderBy: { createdAt: "desc" }, select: { createdAt: true },
  }).catch(() => null);
  return last?.createdAt ?? null;
}

const DISPATCH_STOP_REASONS = new Set([
  "auto_send_disabled", "send_spacing", "outside_send_window", "outside_send_days",
  "global_daily_limit_reached", "campaign_daily_limit_reached",
  "hourly_limit_reached", "campaign_hourly_limit_reached",
  "provider_not_configured", "no_from_address", "health_bounce_stop", "health_complaint_stop",
  // Bounce guard + structural provider failure: every next message would
  // hit the same wall — stop the batch instead of failing the whole queue.
  "bounce_guard_stop", "domain_not_verified", "invalid_api_key",
  "invalid_from_address", "provider_quota_or_account",
]);

/** Unified-queue dispatch (Waves 2–3): approved messages (since-gated) and
 *  due temporary-failure retries go out through the same send path, so
 *  window/days/caps/spacing/cooldown all apply. Stops at the first global
 *  blocker instead of hammering eligibility for the whole queue. */
export async function dispatchApprovedQueue(): Promise<{ dispatched: number; retried: number }> {
  const cfg = await getSchedulingConfig();
  if (!cfg.masterAutoSend) return { dispatched: 0, retried: 0 };
  let dispatched = 0;
  let retried = 0;

  if (cfg.autoSendApproved && cfg.autoSendApprovedSince) {
    const approved = await prisma.emailMessage.findMany({
      where: {
        direction: "Outbound", status: "Approved", contentGenerated: true,
        sendHoldReason: null,
        AND: [
          NOT_TEST_EMAIL,
          {
            OR: [
              { approvedAt: { gte: new Date(cfg.autoSendApprovedSince) } },
              // Explicit structural-failure requeue is an owner dispatch
              // decision: it goes out even if approved before the
              // auto-dispatch since-stamp (caps/window still apply).
              { requeueCount: { gt: 0 }, failureKind: "structural", sentAt: null },
            ],
          },
          // Frozen work must not head the queue: a paused campaign's approved
          // message would hit campaign_paused, a stop reason, and block every
          // active campaign behind it.
          { OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }] },
        ],
      } as any,
      orderBy: { approvedAt: "asc" }, take: 20, select: { id: true, status: true, approvedAt: true, contentGenerated: true, requeueCount: true, failureKind: true },
    });
    for (const m of approved) {
      if (!isAutoDispatchEligible(m, cfg)) continue;
      const res = await sendApprovedEmail({ id: m.id, automated: true }).catch(() => ({ ok: false, error: "exception" }) as any);
      if (res.ok) { dispatched++; continue; }
      const reasons: string[] = [...((res as any).reasons ?? [(res as any).error]), (res as any).failureCode].filter(Boolean);
      if (reasons.some((r) => DISPATCH_STOP_REASONS.has(r))) break;
    }
  }

  const retries = await prisma.emailMessage.findMany({
    where: {
      direction: "Outbound", status: "Failed", sendHoldReason: "temporary_failure", holdUntil: { lte: new Date() },
      AND: [NOT_TEST_EMAIL],
      OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }],
    } as any,
    orderBy: { holdUntil: "asc" }, take: 20, select: { id: true },
  });
  for (const m of retries) {
    const res = await sendApprovedEmail({ id: m.id, automated: true }).catch(() => ({ ok: false, error: "exception" }) as any);
    if (res.ok) { retried++; continue; }
    const reasons: string[] = [...((res as any).reasons ?? [(res as any).error]), (res as any).failureCode].filter(Boolean);
    if (reasons.some((r) => DISPATCH_STOP_REASONS.has(r))) break;
  }
  return { dispatched, retried };
}


/** Due pre-written closings auto-send (owner 2026-12-26, full automation).
 *  A closing_held draft whose due date arrived sends itself — system
 *  approval, no owner decision — when its campaign is Active
 *  RestrictedAutoSend, the journey is still active, and there is no reply,
 *  bounce/complaint or suppression. Send-time eligibility still enforces
 *  window/days/caps/spacing/cooldown; a blocked attempt reverts to the held
 *  draft for the next worker tick instead of stranding it Approved. */
export async function dispatchDueClosings(now = new Date()): Promise<{ closings: number }> {
  const cfg = await getSchedulingConfig();
  if (!cfg.masterAutoSend) return { closings: 0 };
  const due = await prisma.emailMessage.findMany({
    where: {
      direction: "Outbound", status: "Draft", contentGenerated: true,
      // Legacy closings (mq-final, flag never stamped) are due closings too.
      OR: [
        { sendHoldReason: "closing_held" },
        { sendHoldReason: null, journeyStepId: { endsWith: "-final" } },
      ],
      holdUntil: { lte: now },
      AND: [NOT_TEST_EMAIL],
      campaign: { status: "Active", sendingPaused: false, mode: "RestrictedAutoSend", followupEnabled: true },
    },
    orderBy: { holdUntil: "asc" }, take: 20,
    include: { campaign: { select: { status: true, sendingPaused: true, mode: true, name: true } },
               opportunity: { select: { id: true, journeyStatus: true, outreachStoppedAt: true, company: { select: { outreachStoppedAt: true } } } } },
  });
  let closings = 0;
  for (const m of due as any[]) {
    const [inbound, bounced, suppressed] = await Promise.all([
      m.opportunityId ? prisma.emailMessage.count({ where: { opportunityId: m.opportunityId, direction: "Inbound", AND: [humanReplyWhere(Prisma.AnyNull)] } as any }) : Promise.resolve(0),
      m.opportunityId ? prisma.emailMessage.count({ where: { opportunityId: m.opportunityId, direction: "Outbound", status: { in: ["Bounced", "Complained"] } } }) : Promise.resolve(0),
      prisma.suppression.findUnique({ where: { email: m.toEmail.trim().toLowerCase() }, select: { id: true } }),
    ]);
    const eligible = isClosingAutoDispatchEligible({
      status: m.status, contentGenerated: m.contentGenerated,
      sendHoldReason: m.sendHoldReason, holdUntil: m.holdUntil, journeyStepId: m.journeyStepId,
      campaignStatus: m.campaign?.status, campaignSendingPaused: m.campaign?.sendingPaused,
      campaignMode: m.campaign?.mode, journeyStatus: m.opportunity?.journeyStatus,
      hasInbound: inbound > 0, hasBounceOrComplaint: bounced > 0, suppressed: !!suppressed,
      masterAutoSend: cfg.masterAutoSend, now,
    }) && !m.opportunity?.outreachStoppedAt && !m.opportunity?.company?.outreachStoppedAt;
    if (!eligible) {
      // Reply/bounce/unsub/stop: the closing must never go out.
      if (inbound > 0 || bounced > 0 || suppressed) {
        // Exact stop kind from the evidence in hand, never the generic list.
        const stopKind = bounced > 0
          ? (await prisma.emailMessage.count({ where: { opportunityId: m.opportunityId, direction: "Outbound", status: "Complained" } }).catch(() => 0)) > 0
            ? "journey_stopped_complained" : "journey_stopped_bounced"
          : inbound > 0 ? "journey_stopped_replied" : "journey_stopped_suppressed";
        await prisma.emailMessage.update({ where: { id: m.id },
          data: { sendHoldReason: stopKind, holdUntil: null } as any }).catch(() => {});
      }
      continue;
    }
    try {
      await approveEmail(m.id, "journey-closing", "system" as any);
    } catch { continue; }
    const res = await sendApprovedEmail({ id: m.id, automated: true }).catch(() => ({ ok: false, error: "exception" }) as any);
    if (res.ok) {
      closings++;
      await logOperation({ tool: "journey.closing_auto_send", source: "system", status: "ok",
        summary: `رسالة أخيرة أُرسلت آلياً عند استحقاقها: ${m.subject} → ${m.toEmail}` }).catch(() => {});
      continue;
    }
    // Blocked by window/cap/spacing/cooldown: back to held-due for next tick
    // (temporary provider failure keeps its own retry state).
    const reasons: string[] = [...((res as any).reasons ?? [(res as any).error]), (res as any).failureCode].filter(Boolean);
    if (!(res as any).willRetry) {
      await prisma.emailMessage.update({ where: { id: m.id },
        data: { status: "Draft", approvedAt: null, approvedBy: null, sendHoldReason: "closing_held", holdUntil: now } as any }).catch(() => {});
    }
    if (reasons.some((r) => DISPATCH_STOP_REASONS.has(r))) break;
  }
  return { closings };
}

export async function runDueJourney(): Promise<{ scheduled: number; timeDue: number; executed: number; dispatched: number; retried: number; closings: number; templateGen: { generated: number; tasksCreated: number; waiting: number } }> {
  await recordSchedulerHeartbeat();
  let executed = 0;

  // 1) Delayed scheduled actions from event triggers.
  const dueActions = await prisma.journeyAction.findMany({
    where: { status: "pending", dueAt: { lte: new Date() } },
    orderBy: { dueAt: "asc" },
    take: 20, // capped per minute: resume never bursts
  });
  for (const a of dueActions) {
    const res = await runJourneyStep(a.opportunityId, a.stepId).catch(() => ({ ok: false }) as any);
    // A paused campaign / outreach stop leaves the action pending — do not consume it.
    if ((res as any).skipped) continue;
    // Journey no longer active (replied / closed / stopped) → cancel the action.
    const status = (res as any).cancelled ? "cancelled" : res.ok ? "done" : "failed";
    await prisma.journeyAction.update({ where: { id: a.id }, data: { status } }).catch(() => {});
    if (res.ok) executed++;
  }

  // 2) Time-trigger steps that are due now.
  const due = await getJourneyDue();
  for (const d of due) {
    const res = await runJourneyStep(d.opportunityId, d.step.id).catch(() => ({ ok: false }));
    if (res.ok) executed++;
  }

  const { runDueTemplateGeneration } = await import("./template-generation");
  const templateGen = await runDueTemplateGeneration().catch(() => ({ generated: 0, tasksCreated: 0, waiting: 0 }));
  const { closings } = await dispatchDueClosings().catch(() => ({ closings: 0 }));
  const { dispatched, retried } = await dispatchApprovedQueue().catch(() => ({ dispatched: 0, retried: 0 }));
  return { scheduled: dueActions.length, timeDue: due.length, executed, dispatched, retried, closings, templateGen };
}

export type JourneyDueItem = {
  opportunityId: string;
  company: string;
  campaignId: string | null;
  campaign: string;
  step: JourneyStep;
  daysSince: number;
  reason: string;
};

/**
 * Time-based journey steps that are due now (no_open / no_reply after N days),
 * computed on demand. Surfaced in the re-target queue and to Claude via MCP so
 * they run on the next scheduled run.
 */
export async function getJourneyDue(): Promise<JourneyDueItem[]> {
  const opps = await prisma.opportunity.findMany({
    where: {
      journeyStatus: "active",
      status: { notIn: ["Won", "Lost", "Replied"] },
      campaignId: { not: null },
      // A stopped/paused campaign contributes NO due steps (2026-12-25:
      // the paused insurance campaign alone surfaced 44 due steps in the
      // unified queue + retarget tab with send-now buttons, and made every
      // /followups load compute them). runJourneyStep already skipped them;
      // the due list must agree. They reappear on resume.
      campaign: { status: "Active", sendingPaused: false, followupEnabled: true, mode: { not: "ResearchOnly" } },
      ...NOT_TEST_OPPORTUNITY,
    },
    include: {
      company: { select: { nameAr: true, nameEn: true } },
      campaign: { select: { name: true, journey: true, status: true, sendingPaused: true, followupEnabled: true } },
      // Only the fields the due computation reads — never full bodies.
      emails: {
        where: { direction: "Outbound" },
        orderBy: { sentAt: "desc" },
        select: { status: true, sentAt: true, journeyStepId: true },
      },
    },
    take: 500,
  });

  const now = Date.now();
  const cfg = await getSchedulingConfig();
  // Batched inbound counts (was one count query per opportunity — N+1 that
  // made /followups time out in production with hundreds of active opps).
  const inboundCounts = opps.length
    ? await prisma.emailMessage.groupBy({
        by: ["opportunityId"],
        where: { opportunityId: { in: opps.map((o) => o.id) }, direction: "Inbound", AND: [humanReplyWhere(Prisma.AnyNull)] } as any,
        _count: { _all: true },
      }).catch(() => [])
    : [];
  const inboundByOpp = new Map(inboundCounts.map((r: any) => [r.opportunityId, r._count._all]));
  const out: JourneyDueItem[] = [];
  for (const opp of opps) {
    const journey = parseJourney((opp as any).campaign?.journey);
    if (!isFollowupEnabled((opp as any).campaign, journey.enabled) || !journey.steps?.length) continue;

    const outbound = (opp as any).emails as any[];
    const lastSent = outbound.find((e) => e.sentAt);
    if (!lastSent?.sentAt) continue;
    const sentRows = outbound.filter((e) => e.sentAt && ["Sent", "Delivered", "Opened", "Clicked"].includes(e.status));
    const firstSent = sentRows.length ? sentRows[sentRows.length - 1].sentAt : null;
    if (journeyCapReached({ sentToClient: sentRows.length, firstSentAt: firstSent, eff: cfg })) continue;
    const daysSince = Math.floor((now - new Date(lastSent.sentAt).getTime()) / 86400000);

    const anyInbound = inboundByOpp.get(opp.id) ?? 0;
    const anyOpened = outbound.some((e) => ["Opened", "Clicked"].includes(e.status));

    for (const [stepIdx, step] of journey.steps.entries()) {
      const on = step.trigger?.on;
      if (on !== "no_open" && on !== "no_reply") continue;
      const afterDays = step.trigger.afterDays ?? 3;
      const isClosing = on === "no_reply";
      const priorSteps = journey.steps.slice(0, stepIdx);
      const priorSent = outbound.filter((e) => e.journeyStepId && priorSteps.some((ps) => ps.id === e.journeyStepId) && e.sentAt)
        .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime())[0];
      const hasUnsentPrior = outbound.some((e) => e.journeyStepId && priorSteps.some((ps) => ps.id === e.journeyStepId) && ["Draft", "Approved", "Queued"].includes(e.status));
      const seq = evaluateStepSequencing({
        isClosingStep: isClosing, hasUnsentPriorStep: hasUnsentPrior,
        priorStepSentAt: priorSent?.sentAt, initialSentAt: lastSent.sentAt, afterDays,
      });
      if (!seq.due) continue;
      if (anyInbound > 0) continue; // replied: follow-up auto-stopped
      if (on === "no_open" && anyOpened) continue;
      // Fired = an outbound email already carries this step id (already loaded).
      if (outbound.some((e) => e.journeyStepId === step.id)) continue;
      out.push({
        opportunityId: opp.id,
        company: (opp as any).company?.nameAr || (opp as any).company?.nameEn || opp.id,
        campaignId: opp.campaignId,
        campaign: (opp as any).campaign?.name ?? "",
        step,
        daysSince,
        reason: on === "no_open" ? "لم تُفتح" : "لم يُرد",
      });
    }
  }
  return out;
}

/** Pending scheduled (delayed) journey actions, for display / MCP.
 * Paused/stopped campaigns are excluded: their steps are frozen with no
 * send date until resume, and an agent reading dueAt would misreport
 * them as upcoming sends. */
export async function getScheduledJourneyActions() {
  const [rows, active] = await Promise.all([
    prisma.journeyAction.findMany({
      where: { status: "pending" },
      orderBy: { dueAt: "asc" },
      take: 200,
    }),
    prisma.campaign.findMany({
      where: { status: "Active", sendingPaused: false }, select: { id: true },
    }).catch(() => []),
  ]);
  const activeIds = new Set(active.map((c: any) => c.id));
  const orphanOppIds = [...new Set(rows.filter((r: any) => !r.campaignId).map((r: any) => r.opportunityId))];
  const orphanBlocked = new Set(
    (orphanOppIds.length
      ? await prisma.opportunity.findMany({
          where: { id: { in: orphanOppIds } },
          select: { id: true, campaign: { select: { status: true, sendingPaused: true } } },
        }).catch(() => [])
      : []
    ).filter((o: any) => o.campaign && isCampaignSendingPaused(o.campaign)).map((o: any) => o.id),
  );
  return rows.filter((r: any) =>
    r.campaignId ? activeIds.has(r.campaignId) : !orphanBlocked.has(r.opportunityId),
  );
}

/** Execute a specific due step now (used by the re-target UI / MCP). */
/** Count of scheduled journey steps that are waiting (due but not yet sent) for a
 *  campaign — shown in the "paused since … · N pending" alert. */
/** ALL frozen work of a paused campaign (steps pending/held + drafts +
 * approved + retries) — the banner number must match the frozen counter. */
export async function countPendingJourney(campaignId: string): Promise<number> {
  const [actions, mail] = await Promise.all([
    prisma.journeyAction.count({ where: { campaignId, status: { in: ["pending", "held"] } } }).catch(() => 0),
    prisma.emailMessage.count({
      where: { campaignId, direction: "Outbound", status: { in: ["Draft", "Approved"] }, AND: [NOT_TEST_EMAIL as any] },
    }).catch(() => 0),
  ]);
  return actions + mail;
}

/** A campaign blocks all outreach while its sending switch is off or its status
 *  is not Active. Journey steps that come due during a pause stay pending. */
export function isCampaignSendingPaused(campaign?: { status?: string; sendingPaused?: boolean } | null): boolean {
  if (!campaign) return false;
  return !!campaign.sendingPaused || campaign.status === "Paused" || campaign.status === "Archived" || campaign.status === "Draft";
}

export async function runJourneyStep(
  opportunityId: string,
  stepId: string,
): Promise<{ ok: boolean; error?: string; skipped?: boolean; cancelled?: boolean }> {
  const opp = await prisma.opportunity.findUnique({
    where: { id: opportunityId },
    include: { company: true, campaign: true },
  });
  if (!opp || !opp.campaign) return { ok: false, error: "not_found" };
  // The journey is no longer active for this opportunity (customer replied, deal
  // closed, or it was stopped) — cancel the step so no follow-up goes out.
  if (opp.journeyStatus !== "active") return { ok: false, cancelled: true };
  // Paused campaign OR a manual outreach stop (on the opportunity or its company):
  // leave the step pending (do not execute, do not create a draft). It runs on the
  // next cron tick after the campaign resumes / the stop is lifted.
  if (isCampaignSendingPaused(opp.campaign)) return { ok: false, skipped: true };
  if (opp.outreachStoppedAt || (opp.company as any)?.outreachStoppedAt) return { ok: false, skipped: true };
  const journey = parseJourney(opp.campaign.journey);
  if (!isFollowupEnabled(opp.campaign, journey.enabled)) return { ok: false, skipped: true, error: "followup_disabled" };
  const step = journey.steps?.find((s) => s.id === stepId);
  if (!step) return { ok: false, error: "step_not_found" };
  await executeStep(opp as any, step);
  return { ok: true };
}

/** On campaign resume (owner 2026-12-26): EVERYTHING resumes from the
 *  resume moment. Pending actions are rescheduled from resumeAt preserving
 *  order/intervals under daily cap + send window (no overdue diversion to
 *  human review, however long the pause). Event steps (opened/clicked) that
 *  landed while stopped prepared nothing then; they are re-derived here
 *  from the recorded opens/clicks and scheduled from the resume moment. */
export async function rescheduleOnResume(campaignId: string, resumeAt = new Date()) {
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return { rescheduled: 0, review: 0 };
  // Re-derive event-trigger steps missed while stopped.
  const journey = parseJourney((campaign as any).journey);
  if (isFollowupEnabled(campaign as any, journey.enabled) && journey.steps?.length) {
    const eventSteps = journey.steps.filter((st) => st.trigger.on === "opened" || st.trigger.on === "clicked");
    if (eventSteps.length) {
      const opps = await prisma.opportunity.findMany({
        where: { campaignId, journeyStatus: "active", status: { notIn: ["Won", "Lost"] }, outreachStoppedAt: null },
        select: { id: true, emails: { where: { direction: "Outbound" }, select: { status: true, journeyStepId: true } } },
        take: 500,
      }).catch(() => []);
      for (const opp of opps as any[]) {
        for (const step of eventSteps) {
          if (opp.emails.some((e: any) => e.journeyStepId === step.id)) continue;
          const fired = step.trigger.on === "clicked"
            ? opp.emails.some((e: any) => e.status === "Clicked")
            : opp.emails.some((e: any) => ["Opened", "Clicked"].includes(e.status));
          if (!fired || await hasPendingAction(opp.id, step.id)) continue;
          await prisma.journeyAction.create({
            data: { opportunityId: opp.id, campaignId, stepId: step.id,
              dueAt: new Date(resumeAt.getTime() + Math.max(0, Number(step.delayMinutes) || 0) * 60000),
              triggeredBy: step.trigger.on },
          }).catch(() => {});
        }
      }
    }
  }
  const actions = await prisma.journeyAction.findMany({
    where: { campaignId, status: "pending" }, orderBy: { dueAt: "asc" }, take: 500,
  });
  const eff = await getEffectiveScheduling(campaign as any);
  const plan = planResumeReschedule(actions, resumeAt, {
    dailyLimit: eff.campaignDailyLimit,
    sendWindowStart: eff.windowStart, sendWindowEnd: eff.windowEnd,
    spacingMinutes: eff.spacingMinutes, sendDays: eff.sendDays,
    overdueReviewDays: eff.overdueReviewDays,
  });
  for (const a of plan.assignments) {
    await prisma.journeyAction.update({ where: { id: a.id }, data: { dueAt: a.newDueAt, holdReason: null } as any }).catch(() => {});
  }
  for (const r of plan.review) {
    await prisma.journeyAction.update({ where: { id: r.id }, data: { status: "held", holdReason: r.reason } as any }).catch(() => {});
  }
  await logOperation({ tool: "journey.resume_reschedule", source: "system", status: "ok",
    summary: `استئناف حملة ${campaign.name}: أُعيدت جدولة ${plan.assignments.length} من لحظة الاستئناف بترتيبها وفواصلها` }).catch(() => {});
  return { rescheduled: plan.assignments.length, review: plan.review.length };
}
export { isWithinSendWindow, nextSendWindowStart };

/** Resume preview (Wave 3): exactly what confirming resume will do, computed
 *  with the same plan rescheduleOnResume will apply — shown BEFORE confirm.
 *  Applies nothing. */
export async function previewResume(campaignId: string, resumeAt = new Date()) {
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return null;
  const eff = await getEffectiveScheduling(campaign as any);
  const actions = await prisma.journeyAction.findMany({
    where: { campaignId, status: "pending" }, orderBy: { dueAt: "asc" }, take: 500,
  });
  const plan = planResumeReschedule(actions, resumeAt, {
    dailyLimit: eff.campaignDailyLimit,
    sendWindowStart: eff.windowStart, sendWindowEnd: eff.windowEnd,
    spacingMinutes: eff.spacingMinutes, sendDays: eff.sendDays,
    overdueReviewDays: eff.overdueReviewDays,
  });
  const oppIds = [...new Set(actions.map((a: any) => a.opportunityId))];
  const opps = oppIds.length
    ? await prisma.opportunity.findMany({
        where: { id: { in: oppIds } },
        include: { company: { select: { nameAr: true, nameEn: true } } },
      })
    : [];
  const oppById = new Map(opps.map((o: any) => [o.id, o]));
  const actionById = new Map(actions.map((a: any) => [a.id, a]));
  const companyOf = (actionId: string) => {
    const a: any = actionById.get(actionId);
    const opp: any = a ? oppById.get(a.opportunityId) : null;
    return opp?.company?.nameAr || opp?.company?.nameEn || "—";
  };
  const [approved, drafts, templates, heldActions] = await Promise.all([
    prisma.emailMessage.count({ where: { campaignId, direction: "Outbound", status: "Approved", contentGenerated: true } }),
    prisma.emailMessage.count({ where: { campaignId, direction: "Outbound", status: "Draft", contentGenerated: true } }),
    prisma.emailMessage.count({ where: { campaignId, direction: "Outbound", status: { in: ["Draft", "Approved"] }, contentGenerated: false } }),
    prisma.journeyAction.count({ where: { campaignId, status: "held" } }),
  ]);
  return {
    campaignName: campaign.name,
    status: campaign.status,
    sendingPaused: campaign.sendingPaused,
    assignments: plan.assignments.slice(0, 10).map((a) => ({
      company: companyOf(a.id),
      newDueAt: a.newDueAt.toISOString(),
    })),
    rescheduled: plan.assignments.length,
    review: plan.review.length,
    reviewCompanies: plan.review.slice(0, 10).map((r) => companyOf(r.id)),
    firstAt: plan.assignments.length ? plan.assignments[0].newDueAt.toISOString() : null,
    lastAt: plan.assignments.length ? plan.assignments[plan.assignments.length - 1].newDueAt.toISOString() : null,
    approved,
    drafts,
    templates,
    heldActions,
    dailyLimit: eff.campaignDailyLimit,
    spacingMinutes: eff.spacingMinutes,
    overdueReviewDays: eff.overdueReviewDays,
  };
}
