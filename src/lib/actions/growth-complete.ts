"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";

/** Server actions for the complete-growth backend. Every action requires a
 *  session and delegates to the service layer — contracts in
 *  docs/COMPLETE-GROWTH-CONTRACTS.md. */

async function requireSession() {
  const session = await getSession();
  if (!session) throw new Error("unauthorized");
  return session;
}
const parseJson = (v: FormDataEntryValue | null, fallback: any) => {
  try { return JSON.parse(String(v ?? "")); } catch { return fallback; }
};
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

// ------------------------------------------------------------- notifications
export async function markNotificationReadAction(fd: FormData) {
  await requireSession();
  const { markNotificationRead } = await import("@/lib/services/notifications-center");
  const res = await markNotificationRead(str(fd, "id"));
  revalidatePath("/", "layout");
  return res;
}
export async function markAllNotificationsReadAction() {
  await requireSession();
  const { markAllNotificationsRead } = await import("@/lib/services/notifications-center");
  const res = await markAllNotificationsRead();
  revalidatePath("/", "layout");
  return res;
}

// --------------------------------------------------------------------- A/B
export async function applyAbWinnerAction(fd: FormData) {
  const session = await requireSession();
  const { applyAbWinner } = await import("@/lib/services/growth");
  const res = await applyAbWinner(str(fd, "campaignId"), str(fd, "stepId"), {
    winner: (str(fd, "winner") || undefined) as any,
    force: fd.get("force") === "1",
    by: session.email,
  });
  revalidatePath(`/campaigns/${str(fd, "campaignId")}`);
  return res;
}

// ------------------------------------------------------------ channel tasks
export async function completeChannelTaskAction(fd: FormData) {
  await requireSession();
  const { completeChannelTask } = await import("@/lib/services/channel-tasks");
  const res = await completeChannelTask(str(fd, "id"), str(fd, "result") || undefined);
  revalidatePath("/followups");
  return res;
}
export async function snoozeChannelTaskAction(fd: FormData) {
  await requireSession();
  const { snoozeChannelTask } = await import("@/lib/services/channel-tasks");
  const until = new Date(str(fd, "until"));
  const res = await snoozeChannelTask(str(fd, "id"), until);
  revalidatePath("/followups");
  return res;
}
export async function cancelChannelTaskAction(fd: FormData) {
  await requireSession();
  const { cancelChannelTask } = await import("@/lib/services/channel-tasks");
  const res = await cancelChannelTask(str(fd, "id"), str(fd, "reason") || undefined);
  revalidatePath("/followups");
  return res;
}
export async function createChannelTaskAction(fd: FormData) {
  await requireSession();
  const { createChannelTask } = await import("@/lib/services/channel-tasks");
  const res = await createChannelTask({
    channel: str(fd, "channel") || "call",
    title: str(fd, "title"),
    instructions: str(fd, "instructions"),
    dueAt: str(fd, "dueAt") ? new Date(str(fd, "dueAt")) : new Date(),
    companyId: str(fd, "companyId") || null,
    opportunityId: str(fd, "opportunityId") || null,
    createdBy: "ui",
  });
  revalidatePath("/followups");
  return { ok: true, created: res.created, taskId: res.task?.id };
}

// ------------------------------------------------------------- saved replies
export async function createSavedReplyAction(fd: FormData) {
  await requireSession();
  const { createSavedReply } = await import("@/lib/services/saved-replies");
  const res = await createSavedReply({ label: str(fd, "label"), body: str(fd, "body"), intent: str(fd, "intent") || null });
  revalidatePath("/inbox");
  return res.ok ? { ok: true, id: res.reply.id } : res;
}
export async function updateSavedReplyAction(fd: FormData) {
  await requireSession();
  const { updateSavedReply } = await import("@/lib/services/saved-replies");
  const res = await updateSavedReply(str(fd, "id"), {
    label: str(fd, "label") || undefined, body: str(fd, "body") || undefined,
    intent: fd.has("intent") ? (str(fd, "intent") || null) : undefined,
    active: fd.has("active") ? fd.get("active") === "1" : undefined,
  });
  revalidatePath("/inbox");
  return res.ok ? { ok: true, id: res.reply.id } : res;
}
export async function deleteSavedReplyAction(fd: FormData) {
  await requireSession();
  const { deleteSavedReply } = await import("@/lib/services/saved-replies");
  const res = await deleteSavedReply(str(fd, "id"));
  revalidatePath("/inbox");
  return res;
}

// -------------------------------------------------------------------- inbox
export async function setReplyIntentAction(fd: FormData) {
  const session = await requireSession();
  const { setReplyIntent } = await import("@/lib/services/emails");
  const res = await setReplyIntent(str(fd, "id"), str(fd, "intent") as any, session.email);
  revalidatePath("/inbox");
  return res;
}
export async function linkReplyToNextTaskAction(fd: FormData) {
  await requireSession();
  const { linkReplyToNextTask } = await import("@/lib/services/emails");
  const res = await linkReplyToNextTask(str(fd, "id"), {
    channel: str(fd, "channel") || undefined,
    title: str(fd, "title") || undefined,
    instructions: str(fd, "instructions") || undefined,
    dueAt: str(fd, "dueAt") ? new Date(str(fd, "dueAt")) : undefined,
  });
  revalidatePath("/inbox");
  revalidatePath("/followups");
  return res.ok ? { ok: true, created: res.created, taskId: res.task?.id, intent: res.intent } : res;
}

// ------------------------------------------------------------------ pipeline
export async function moveOpportunityStageAction(fd: FormData) {
  const session = await requireSession();
  const { moveOpportunityStage } = await import("@/lib/services/pipeline");
  const res = await moveOpportunityStage(str(fd, "opportunityId"), str(fd, "status"), {
    nextAction: str(fd, "nextAction") || undefined,
    followupAt: fd.has("followupAt") ? (str(fd, "followupAt") || null) : undefined,
    outcomeReason: str(fd, "outcomeReason") || undefined,
    dealValueSar: str(fd, "dealValueSar") ? Number(str(fd, "dealValueSar")) : undefined,
    by: session.email,
  });
  revalidatePath("/opportunities");
  return res.ok ? { ok: true, from: res.from, to: res.to } : res;
}

// ------------------------------------------------------------------- booking
export async function updateBookingSettingsAction(fd: FormData) {
  await requireSession();
  const { updateBookingSettings } = await import("@/lib/services/booking");
  const res = await updateBookingSettings(str(fd, "slug") || "meeting", {
    enabled: fd.has("enabled") ? fd.get("enabled") === "1" : undefined,
    title: str(fd, "title") || undefined,
    description: fd.has("description") ? str(fd, "description") : undefined,
    durationMinutes: str(fd, "durationMinutes") ? Number(str(fd, "durationMinutes")) : undefined,
    bufferMinutes: str(fd, "bufferMinutes") ? Number(str(fd, "bufferMinutes")) : undefined,
    minNoticeHours: str(fd, "minNoticeHours") ? Number(str(fd, "minNoticeHours")) : undefined,
    maxDaysAhead: str(fd, "maxDaysAhead") ? Number(str(fd, "maxDaysAhead")) : undefined,
    timezone: str(fd, "timezone") || undefined,
    weeklyHours: fd.has("weeklyHours") ? parseJson(fd.get("weeklyHours"), undefined) : undefined,
  });
  revalidatePath("/settings");
  return res.ok ? { ok: true } : res;
}
export async function cancelBookingAction(fd: FormData) {
  await requireSession();
  const { cancelBooking } = await import("@/lib/services/booking");
  const res = await cancelBooking(str(fd, "id"), undefined, true);
  revalidatePath("/followups");
  return res;
}

// ------------------------------------------------------------------- journey
export async function saveJourneyAction(fd: FormData) {
  const session = await requireSession();
  const { saveJourney } = await import("@/lib/services/journey-builder");
  const journey = parseJson(fd.get("journey"), null) ?? {
    enabled: fd.get("enabled") === "1" || fd.get("enabled") === "on",
    steps: parseJson(fd.get("steps"), []),
  };
  const res = await saveJourney(str(fd, "campaignId"), journey, session.email);
  revalidatePath(`/campaigns/${str(fd, "campaignId")}`);
  return res.ok ? { ok: true } : { ok: false, errors: res.errors };
}
export async function addJourneyStepAction(fd: FormData) {
  const session = await requireSession();
  const { addJourneyStep } = await import("@/lib/services/journey-builder");
  const res = await addJourneyStep(str(fd, "campaignId"), parseJson(fd.get("step"), {}),
    str(fd, "index") ? Number(str(fd, "index")) : undefined, session.email);
  revalidatePath(`/campaigns/${str(fd, "campaignId")}`);
  return res.ok ? { ok: true } : { ok: false, errors: res.errors };
}
export async function removeJourneyStepAction(fd: FormData) {
  const session = await requireSession();
  const { removeJourneyStep } = await import("@/lib/services/journey-builder");
  const res = await removeJourneyStep(str(fd, "campaignId"), str(fd, "stepId"), session.email);
  revalidatePath(`/campaigns/${str(fd, "campaignId")}`);
  return res.ok ? { ok: true } : { ok: false, errors: res.errors };
}
export async function reorderJourneyStepAction(fd: FormData) {
  const session = await requireSession();
  const { reorderJourneyStep } = await import("@/lib/services/journey-builder");
  const res = await reorderJourneyStep(str(fd, "campaignId"), str(fd, "stepId"), Number(str(fd, "toIndex")), session.email);
  revalidatePath(`/campaigns/${str(fd, "campaignId")}`);
  return res.ok ? { ok: true } : { ok: false, errors: res.errors };
}

// ------------------------------------------------------------------ triggers
export async function createTriggerRuleAction(fd: FormData) {
  await requireSession();
  const { createTriggerRule } = await import("@/lib/services/triggers");
  const res = await createTriggerRule({
    name: str(fd, "name"), kind: str(fd, "kind"),
    source: (str(fd, "source") || "existing") as any,
    withinDays: str(fd, "withinDays") ? Number(str(fd, "withinDays")) : undefined,
    action: (str(fd, "action") || "task") as any,
    intervalHours: str(fd, "intervalHours") ? Number(str(fd, "intervalHours")) : undefined,
  });
  revalidatePath("/settings");
  return res.ok ? { ok: true, id: res.rule.id, source: res.rule.source, sourceLabel: res.rule.sourceLabel } : res;
}
export async function updateTriggerRuleAction(fd: FormData) {
  await requireSession();
  const { updateTriggerRule } = await import("@/lib/services/triggers");
  const patch: any = {};
  for (const k of ["name", "kind", "source", "action"]) if (fd.has(k)) patch[k] = str(fd, k);
  for (const k of ["withinDays", "intervalHours"]) if (str(fd, k)) patch[k] = Number(str(fd, k));
  if (fd.has("enabled")) patch.enabled = fd.get("enabled") === "1";
  const res = await updateTriggerRule(str(fd, "id"), patch);
  revalidatePath("/settings");
  return res.ok ? { ok: true } : res;
}
export async function deleteTriggerRuleAction(fd: FormData) {
  await requireSession();
  const { deleteTriggerRule } = await import("@/lib/services/triggers");
  const res = await deleteTriggerRule(str(fd, "id"));
  revalidatePath("/settings");
  return res;
}
export async function evaluateTriggerRuleAction(fd: FormData) {
  await requireSession();
  const { evaluateTriggerRule } = await import("@/lib/services/triggers");
  const res = await evaluateTriggerRule(str(fd, "id"));
  revalidatePath("/followups");
  return res;
}
export async function recordManualTriggerFactAction(fd: FormData) {
  await requireSession();
  const { recordManualTriggerFact } = await import("@/lib/services/triggers");
  const res = await recordManualTriggerFact(str(fd, "companyId"), {
    commercialRegExpiresAt: fd.has("commercialRegExpiresAt") ? (str(fd, "commercialRegExpiresAt") || null) : undefined,
    licenseExpiresAt: fd.has("licenseExpiresAt") ? (str(fd, "licenseExpiresAt") || null) : undefined,
    tenderMatches: str(fd, "tenderMatches") ? Number(str(fd, "tenderMatches")) : undefined,
    newBranchAt: fd.has("newBranchAt") ? (str(fd, "newBranchAt") || null) : undefined,
  });
  revalidatePath(`/companies/${str(fd, "companyId")}`);
  return res;
}
export async function dismissTriggerEventAction(fd: FormData) {
  await requireSession();
  const { dismissTriggerEvent } = await import("@/lib/services/triggers");
  return dismissTriggerEvent(str(fd, "id"));
}

// ------------------------------------------------------- webhooks/connectors
export async function createWebhookEndpointAction(fd: FormData) {
  await requireSession();
  const { createWebhookEndpoint } = await import("@/lib/services/webhooks-out");
  const res = await createWebhookEndpoint({
    name: str(fd, "name"), url: str(fd, "url"),
    events: parseJson(fd.get("events"), []), secret: str(fd, "secret") || undefined,
  });
  revalidatePath("/settings");
  return res.ok ? { ok: true, endpoint: res.endpoint, secretOnce: res.secretOnce } : res;
}
export async function updateWebhookEndpointAction(fd: FormData) {
  await requireSession();
  const { updateWebhookEndpoint } = await import("@/lib/services/webhooks-out");
  const res = await updateWebhookEndpoint(str(fd, "id"), {
    name: str(fd, "name") || undefined, url: str(fd, "url") || undefined,
    events: fd.has("events") ? parseJson(fd.get("events"), []) : undefined,
    enabled: fd.has("enabled") ? fd.get("enabled") === "1" : undefined,
    secret: str(fd, "secret") || undefined,
  });
  revalidatePath("/settings");
  return res.ok ? { ok: true, endpoint: res.endpoint } : res;
}
export async function deleteWebhookEndpointAction(fd: FormData) {
  await requireSession();
  const { deleteWebhookEndpoint } = await import("@/lib/services/webhooks-out");
  const res = await deleteWebhookEndpoint(str(fd, "id"));
  revalidatePath("/settings");
  return res;
}
export async function testWebhookEndpointAction(fd: FormData) {
  await requireSession();
  const { testWebhookEndpoint } = await import("@/lib/services/webhooks-out");
  return testWebhookEndpoint(str(fd, "id"));
}
export async function saveConnectorAction(fd: FormData) {
  await requireSession();
  const { saveConnector } = await import("@/lib/services/connectors");
  const res = await saveConnector(str(fd, "provider"), {
    enabled: fd.has("enabled") ? fd.get("enabled") === "1" : undefined,
    mode: (str(fd, "mode") || undefined) as any,
    config: parseJson(fd.get("config"), {}),
  });
  revalidatePath("/settings");
  return res;
}
export async function testConnectorAction(fd: FormData) {
  await requireSession();
  const { testConnector } = await import("@/lib/services/connectors");
  return testConnector(str(fd, "provider"));
}
export async function syncInterestedAction(fd: FormData) {
  await requireSession();
  const { syncInterested } = await import("@/lib/services/connectors");
  return syncInterested(str(fd, "provider"));
}

// --------------------------------------------------------------------- phone
export async function logCallAction(fd: FormData) {
  await requireSession();
  const { logCall } = await import("@/lib/services/phone");
  const res = await logCall({
    phone: str(fd, "phone"),
    companyId: str(fd, "companyId") || null,
    opportunityId: str(fd, "opportunityId") || null,
    contactId: str(fd, "contactId") || null,
    direction: (str(fd, "direction") || "outbound") as any,
    status: str(fd, "status") || undefined,
    outcome: str(fd, "outcome") || undefined,
    durationSec: str(fd, "durationSec") ? Number(str(fd, "durationSec")) : undefined,
    transcript: str(fd, "transcript") || undefined,
    summary: str(fd, "summary") || undefined,
    nextAction: str(fd, "nextAction") || undefined,
    followupAt: str(fd, "followupAt") ? new Date(str(fd, "followupAt")) : undefined,
  });
  revalidatePath("/followups");
  return res.ok ? { ok: true, callId: res.call.id, followupTaskId: res.followupTaskId } : res;
}
export async function testPhoneProviderAction() {
  await requireSession();
  const { testPhoneProvider } = await import("@/lib/services/phone");
  return testPhoneProvider();
}

// ------------------------------------------------------------------ whatsapp
export async function saveWhatsAppSettingsAction(fd: FormData) {
  await requireSession();
  const { saveWhatsAppSettings } = await import("@/lib/services/whatsapp-provider");
  const res = await saveWhatsAppSettings({
    enabled: fd.has("enabled") ? fd.get("enabled") === "1" : undefined,
    mode: (str(fd, "mode") || undefined) as any,
    provider: (str(fd, "provider") || undefined) as any,
    phoneNumberId: str(fd, "phoneNumberId") || undefined,
    wabaId: str(fd, "wabaId") || undefined,
    displayPhone: str(fd, "displayPhone") || undefined,
    accessToken: str(fd, "accessToken") || undefined,
    appSecret: str(fd, "appSecret") || undefined,
    verifyToken: str(fd, "verifyToken") || undefined,
    apiKey360: str(fd, "apiKey360") || undefined,
  });
  revalidatePath("/settings");
  return res;
}
export async function testWhatsAppConnectionAction() {
  await requireSession();
  const { testWhatsAppConnection } = await import("@/lib/services/whatsapp-provider");
  return testWhatsAppConnection();
}
export async function setWhatsAppOptInAction(fd: FormData) {
  await requireSession();
  const { setWhatsAppOptIn } = await import("@/lib/services/whatsapp-provider");
  const res = await setWhatsAppOptIn(str(fd, "phone"), fd.get("optedIn") === "1", {
    source: str(fd, "source") || "manual",
    companyId: str(fd, "companyId") || undefined,
    contactId: str(fd, "contactId") || undefined,
  });
  revalidatePath("/settings");
  return res.ok ? { ok: true, status: res.optIn.status } : res;
}
export async function createWhatsAppTemplateAction(fd: FormData) {
  await requireSession();
  const { createWhatsAppTemplate } = await import("@/lib/services/whatsapp-provider");
  const res = await createWhatsAppTemplate({
    name: str(fd, "name"), language: str(fd, "language") || undefined,
    category: str(fd, "category") || undefined, body: str(fd, "body"),
  });
  revalidatePath("/settings");
  return res.ok ? { ok: true, template: res.template } : res;
}
export async function syncWhatsAppTemplatesAction() {
  await requireSession();
  const { syncWhatsAppTemplates } = await import("@/lib/services/whatsapp-provider");
  return syncWhatsAppTemplates();
}
export async function sendWhatsAppMessageAction(fd: FormData) {
  await requireSession();
  const { sendWhatsAppMessage } = await import("@/lib/services/whatsapp-provider");
  return sendWhatsAppMessage({
    phone: str(fd, "phone"), body: str(fd, "body") || undefined,
    templateName: str(fd, "templateName") || undefined,
    templateLanguage: str(fd, "templateLanguage") || undefined,
    templateParams: parseJson(fd.get("templateParams"), []),
    companyId: str(fd, "companyId") || null,
    opportunityId: str(fd, "opportunityId") || null,
  });
}
