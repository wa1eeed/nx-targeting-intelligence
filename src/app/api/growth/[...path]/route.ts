import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Session-protected JSON API over the complete-growth services, for the UI
 *  teams. Path table + payloads documented in docs/COMPLETE-GROWTH-CONTRACTS.md.
 *  Server actions in src/lib/actions/growth-complete.ts mirror the writes. */

async function dispatch(path: string[], method: string, query: URLSearchParams, body: any) {
  const key = `${method} ${path.join("/")}`;
  const q = (k: string) => query.get(k) ?? undefined;
  switch (key) {
    // A/B + interest + company
    case "GET ab": {
      const { getAbResultsByStep } = await import("@/lib/services/growth");
      return getAbResultsByStep(q("campaignId") ?? "");
    }
    case "POST ab/apply-winner": {
      const { applyAbWinner } = await import("@/lib/services/growth");
      return applyAbWinner(body.campaignId, body.stepId, { winner: body.winner, force: body.force, by: body.by });
    }
    case "GET hot": {
      const { searchHotCompanies } = await import("@/lib/services/growth");
      return searchHotCompanies({ q: q("q"), level: q("level") as any, minScore: q("minScore") ? Number(q("minScore")) : undefined, campaignId: q("campaignId"), limit: q("limit") ? Number(q("limit")) : undefined });
    }
    case "GET company-summary": {
      const { getCompanySummary } = await import("@/lib/services/growth");
      return getCompanySummary(q("companyId") ?? "");
    }
    // notifications
    case "GET notifications": {
      const { listNotifications } = await import("@/lib/services/notifications-center");
      return listNotifications({ unreadOnly: q("unread") === "1", kind: q("kind"), take: q("take") ? Number(q("take")) : undefined });
    }
    case "POST notifications/read": {
      const { markNotificationRead, markAllNotificationsRead } = await import("@/lib/services/notifications-center");
      return body.id ? markNotificationRead(body.id) : markAllNotificationsRead();
    }
    // channel tasks
    case "GET channel-tasks": {
      const { listChannelTasks } = await import("@/lib/services/channel-tasks");
      return listChannelTasks({ status: q("status"), channel: q("channel"), companyId: q("companyId"), opportunityId: q("opportunityId"), dueBefore: q("dueBefore") ? new Date(q("dueBefore")!) : undefined });
    }
    case "POST channel-tasks": {
      const { createChannelTask } = await import("@/lib/services/channel-tasks");
      return createChannelTask({ ...body, dueAt: body.dueAt ? new Date(body.dueAt) : undefined, createdBy: "ui" });
    }
    case "POST channel-tasks/complete": {
      const { completeChannelTask } = await import("@/lib/services/channel-tasks");
      return completeChannelTask(body.id, body.result);
    }
    case "POST channel-tasks/snooze": {
      const { snoozeChannelTask } = await import("@/lib/services/channel-tasks");
      return snoozeChannelTask(body.id, new Date(body.until));
    }
    case "POST channel-tasks/cancel": {
      const { cancelChannelTask } = await import("@/lib/services/channel-tasks");
      return cancelChannelTask(body.id, body.reason);
    }
    // deliverability
    case "GET deliverability": {
      const { getDeliverabilityCenter } = await import("@/lib/services/deliverability-center");
      return getDeliverabilityCenter();
    }
    case "GET deliverability/dns": {
      const { checkDomainDns } = await import("@/lib/services/deliverability-center");
      return checkDomainDns(q("domain") ?? "", { dkimSelectors: q("selectors")?.split(",").filter(Boolean) });
    }
    // saved replies + inbox
    case "GET saved-replies": {
      const { listSavedReplies } = await import("@/lib/services/saved-replies");
      return listSavedReplies({ intent: q("intent"), activeOnly: q("all") !== "1" });
    }
    case "POST saved-replies": {
      const { createSavedReply } = await import("@/lib/services/saved-replies");
      return createSavedReply(body);
    }
    case "POST saved-replies/update": {
      const { updateSavedReply } = await import("@/lib/services/saved-replies");
      return updateSavedReply(body.id, body.patch ?? body);
    }
    case "POST saved-replies/delete": {
      const { deleteSavedReply } = await import("@/lib/services/saved-replies");
      return deleteSavedReply(body.id);
    }
    case "GET inbox": {
      const { searchInbox } = await import("@/lib/services/emails");
      return searchInbox({ q: q("q"), intent: q("intent"), classification: q("classification"), state: q("state"), box: q("box") as any, take: q("take") ? Number(q("take")) : undefined, skip: q("skip") ? Number(q("skip")) : undefined });
    }
    case "POST inbox/intent": {
      const { setReplyIntent } = await import("@/lib/services/emails");
      return setReplyIntent(body.id, body.intent, body.by);
    }
    case "POST inbox/next-task": {
      const { linkReplyToNextTask } = await import("@/lib/services/emails");
      return linkReplyToNextTask(body.id, { ...body, dueAt: body.dueAt ? new Date(body.dueAt) : undefined });
    }
    // pipeline + booking admin
    case "GET pipeline": {
      const { getPipelineBoard } = await import("@/lib/services/pipeline");
      return getPipelineBoard({ campaignId: q("campaignId") });
    }
    case "GET pipeline/forecast": {
      const { getPipelineForecast } = await import("@/lib/services/pipeline");
      return getPipelineForecast({ campaignId: q("campaignId") });
    }
    case "POST pipeline/move": {
      const { moveOpportunityStage } = await import("@/lib/services/pipeline");
      return moveOpportunityStage(body.opportunityId, body.status, body);
    }
    case "GET booking/settings": {
      const { getBookingSettings } = await import("@/lib/services/booking");
      return getBookingSettings(q("slug") ?? "meeting");
    }
    case "POST booking/settings": {
      const { updateBookingSettings } = await import("@/lib/services/booking");
      return updateBookingSettings(body.slug ?? "meeting", body.patch ?? body);
    }
    case "GET booking/list": {
      const { listBookings } = await import("@/lib/services/booking");
      return listBookings({ status: q("status"), from: q("from") ? new Date(q("from")!) : undefined });
    }
    case "POST booking/cancel": {
      const { cancelBooking } = await import("@/lib/services/booking");
      return cancelBooking(body.id, undefined, true);
    }
    // journey builder
    case "GET journey": {
      const { getCampaignJourney } = await import("@/lib/services/journey-builder");
      return getCampaignJourney(q("campaignId") ?? "");
    }
    case "POST journey/validate": {
      const { validateJourney } = await import("@/lib/services/journey-builder");
      return validateJourney(body.journey ?? body);
    }
    case "POST journey/simulate": {
      const { simulateCampaignJourney } = await import("@/lib/services/journey-builder");
      return simulateCampaignJourney(body.campaignId, body.events ?? [], body.journey);
    }
    case "POST journey/save": {
      const { saveJourney } = await import("@/lib/services/journey-builder");
      return saveJourney(body.campaignId, body.journey, body.by);
    }
    case "POST journey/step/add": {
      const { addJourneyStep } = await import("@/lib/services/journey-builder");
      return addJourneyStep(body.campaignId, body.step, body.index, body.by);
    }
    case "POST journey/step/remove": {
      const { removeJourneyStep } = await import("@/lib/services/journey-builder");
      return removeJourneyStep(body.campaignId, body.stepId, body.by);
    }
    case "POST journey/step/reorder": {
      const { reorderJourneyStep } = await import("@/lib/services/journey-builder");
      return reorderJourneyStep(body.campaignId, body.stepId, body.toIndex, body.by);
    }
    case "POST journey/step/update": {
      const { updateJourneyStep } = await import("@/lib/services/journey-builder");
      return updateJourneyStep(body.campaignId, body.stepId, body.patch ?? {}, body.by);
    }
    // subscribers + conversion
    case "GET subscribers": {
      const { listSubscribers } = await import("@/lib/services/subscribers");
      return listSubscribers({ status: q("status"), q: q("q") });
    }
    case "GET conversion": {
      const { conversionReport } = await import("@/lib/services/subscribers");
      return conversionReport(q("days") ? Number(q("days")) : 30);
    }
    // triggers (source explicit: existing | manual | webhook)
    case "GET triggers/rules": {
      const { listTriggerRules } = await import("@/lib/services/triggers");
      return listTriggerRules();
    }
    case "POST triggers/rules": {
      const { createTriggerRule } = await import("@/lib/services/triggers");
      return createTriggerRule(body);
    }
    case "POST triggers/rules/update": {
      const { updateTriggerRule } = await import("@/lib/services/triggers");
      return updateTriggerRule(body.id, body.patch ?? body);
    }
    case "POST triggers/rules/delete": {
      const { deleteTriggerRule } = await import("@/lib/services/triggers");
      return deleteTriggerRule(body.id);
    }
    case "POST triggers/evaluate": {
      const { evaluateTriggerRule, evaluateDueTriggerRules } = await import("@/lib/services/triggers");
      return body.id ? evaluateTriggerRule(body.id) : evaluateDueTriggerRules();
    }
    case "POST triggers/manual-fact": {
      const { recordManualTriggerFact } = await import("@/lib/services/triggers");
      return recordManualTriggerFact(body.companyId, body.fact ?? body);
    }
    case "GET triggers/events": {
      const { listTriggerEvents } = await import("@/lib/services/triggers");
      return listTriggerEvents({ status: q("status"), companyId: q("companyId") });
    }
    case "POST triggers/events/dismiss": {
      const { dismissTriggerEvent } = await import("@/lib/services/triggers");
      return dismissTriggerEvent(body.id);
    }
    // webhooks + connectors
    case "GET webhooks": {
      const { listWebhookEndpoints } = await import("@/lib/services/webhooks-out");
      return listWebhookEndpoints();
    }
    case "POST webhooks": {
      const { createWebhookEndpoint } = await import("@/lib/services/webhooks-out");
      return createWebhookEndpoint(body);
    }
    case "POST webhooks/update": {
      const { updateWebhookEndpoint } = await import("@/lib/services/webhooks-out");
      return updateWebhookEndpoint(body.id, body.patch ?? body);
    }
    case "POST webhooks/delete": {
      const { deleteWebhookEndpoint } = await import("@/lib/services/webhooks-out");
      return deleteWebhookEndpoint(body.id);
    }
    case "POST webhooks/test": {
      const { testWebhookEndpoint } = await import("@/lib/services/webhooks-out");
      return testWebhookEndpoint(body.id);
    }
    case "GET webhooks/deliveries": {
      const { listWebhookDeliveries } = await import("@/lib/services/webhooks-out");
      return listWebhookDeliveries({ endpointId: q("endpointId"), status: q("status") });
    }
    case "GET connectors": {
      const { listConnectors } = await import("@/lib/services/connectors");
      return listConnectors();
    }
    case "POST connectors/save": {
      const { saveConnector } = await import("@/lib/services/connectors");
      return saveConnector(body.provider, body);
    }
    case "POST connectors/test": {
      const { testConnector } = await import("@/lib/services/connectors");
      return testConnector(body.provider);
    }
    case "POST connectors/sync": {
      const { syncInterested } = await import("@/lib/services/connectors");
      return syncInterested(body.provider);
    }
    // phone
    case "GET phone/calls": {
      const { listCallLogs } = await import("@/lib/services/phone");
      return listCallLogs({ companyId: q("companyId"), opportunityId: q("opportunityId") });
    }
    case "POST phone/calls": {
      const { logCall } = await import("@/lib/services/phone");
      return logCall({ ...body, followupAt: body.followupAt ? new Date(body.followupAt) : undefined });
    }
    case "POST phone/test": {
      const { testPhoneProvider } = await import("@/lib/services/phone");
      return testPhoneProvider();
    }
    // whatsapp
    case "GET whatsapp/settings": {
      const { getWhatsAppSettings } = await import("@/lib/services/whatsapp-provider");
      return getWhatsAppSettings();
    }
    case "POST whatsapp/settings": {
      const { saveWhatsAppSettings } = await import("@/lib/services/whatsapp-provider");
      return saveWhatsAppSettings(body);
    }
    case "POST whatsapp/test": {
      const { testWhatsAppConnection } = await import("@/lib/services/whatsapp-provider");
      return testWhatsAppConnection();
    }
    case "GET whatsapp/opt-ins": {
      const { listWhatsAppOptIns } = await import("@/lib/services/whatsapp-provider");
      return listWhatsAppOptIns({ status: q("status") });
    }
    case "POST whatsapp/opt-in": {
      const { setWhatsAppOptIn } = await import("@/lib/services/whatsapp-provider");
      return setWhatsAppOptIn(body.phone, body.optedIn === true, body);
    }
    case "GET whatsapp/messages": {
      const { listWhatsAppMessages } = await import("@/lib/services/whatsapp-provider");
      return listWhatsAppMessages({ phone: q("phone"), companyId: q("companyId"), status: q("status") });
    }
    case "POST whatsapp/send": {
      const { sendWhatsAppMessage } = await import("@/lib/services/whatsapp-provider");
      return sendWhatsAppMessage(body);
    }
    case "GET whatsapp/templates": {
      const { listWhatsAppTemplates } = await import("@/lib/services/whatsapp-provider");
      return listWhatsAppTemplates();
    }
    case "POST whatsapp/templates": {
      const { createWhatsAppTemplate } = await import("@/lib/services/whatsapp-provider");
      return createWhatsAppTemplate(body);
    }
    case "POST whatsapp/templates/sync": {
      const { syncWhatsAppTemplates } = await import("@/lib/services/whatsapp-provider");
      return syncWhatsAppTemplates();
    }
    default:
      return null;
  }
}

async function handle(req: Request, params: { path: string[] }, method: string) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  let body: any = {};
  if (method === "POST") {
    try { body = await req.json(); } catch { body = {}; }
  }
  try {
    const result = await dispatch(params.path, method, url.searchParams, body);
    if (result === null || result === undefined) {
      return NextResponse.json({ ok: false, error: "unknown_route" }, { status: 404 });
    }
    return NextResponse.json(result as any);
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message ?? "error") }, { status: 500 });
  }
}

export const GET = (req: Request, ctx: { params: { path: string[] } }) => handle(req, ctx.params, "GET");
export const POST = (req: Request, ctx: { params: { path: string[] } }) => handle(req, ctx.params, "POST");
