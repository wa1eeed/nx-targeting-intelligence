import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// DB integration against the local test Postgres ONLY (localhost:55432).
// Skipped everywhere else — production is never touched by tests.
const DB_OK = (process.env.DATABASE_URL ?? "").includes("55432");
const maybe = DB_OK ? test : test.skip;

let prisma: any;
let campaignId = "", companyId = "", opportunityId = "", stepCampaignId = "";
const stamp = Date.now().toString(36);

before(async () => {
  if (!DB_OK) return;
  ({ prisma } = await import("../src/lib/prisma"));
  const campaign = await prisma.campaign.create({
    data: {
      name: `اختبار نمو ${stamp}`, status: "Active", mode: "ManualApproval",
      journey: {
        enabled: true,
        steps: [
          { id: "step-ab", name: "خطوة اختبار", trigger: { on: "no_reply", afterDays: 3 }, action: "queue", channel: "email", subject: "موضوع A", body: "نص A", abTest: { enabled: true, splitPercentB: 50, subjectB: "موضوع B", bodyB: "نص B" } },
          { id: "step-wa", name: "واتساب", trigger: { on: "clicked" }, action: "queue", channel: "whatsapp", body: "نص واتساب جاهز" },
        ],
      },
    },
  });
  campaignId = campaign.id;
  stepCampaignId = campaign.id;
  const company = await prisma.company.create({
    data: {
      nameEn: `Growth Test ${stamp}`, nameAr: "شركة اختبار النمو",
      email: `growth-${stamp}@example.com`, whatsapp: "05551234567", mobile: "05551234567",
      commercialRegExpiresAt: new Date(Date.now() + 20 * 86400000),
    },
  });
  companyId = company.id;
  const opp = await prisma.opportunity.create({
    data: { companyId, campaignId, need: "اختبار", status: "Contacted", estimatedValue: 4900 },
  });
  opportunityId = opp.id;
});

after(async () => {
  if (!DB_OK) return;
  await prisma.whatsAppMessage.deleteMany({ where: { companyId } }).catch(() => {});
  await prisma.whatsAppOptIn.deleteMany({ where: { phone: "9665551234567" } }).catch(() => {});
  await prisma.journeyTask.deleteMany({ where: { companyId } }).catch(() => {});
  await prisma.notification.deleteMany({ where: { companyId } }).catch(() => {});
  await prisma.triggerEvent.deleteMany({ where: { companyId } }).catch(() => {});
  await prisma.triggerRule.deleteMany({ where: { name: { contains: stamp } } }).catch(() => {});
  await prisma.booking.deleteMany({ where: { email: { contains: stamp } } }).catch(() => {});
  await prisma.subscriber.deleteMany({ where: { email: { contains: stamp } } }).catch(() => {});
  await prisma.pageVisit.deleteMany({ where: { utmCampaign: `test-${stamp}` } }).catch(() => {});
  await prisma.webhookEndpoint.deleteMany({ where: { name: { contains: stamp } } }).catch(() => {});
  await prisma.savedReply.deleteMany({ where: { label: { contains: stamp } } }).catch(() => {});
  await prisma.callLog.deleteMany({ where: { companyId } }).catch(() => {});
  await prisma.emailMessage.deleteMany({ where: { campaignId } }).catch(() => {});
  await prisma.opportunity.deleteMany({ where: { companyId } }).catch(() => {});
  await prisma.company.deleteMany({ where: { id: companyId } }).catch(() => {});
  await prisma.campaign.deleteMany({ where: { id: campaignId } }).catch(() => {});
  await prisma.$disconnect();
});

maybe("A/B live results per step + apply winner stops loser, messages untouched", async () => {
  const { getAbResultsByStep, applyAbWinner } = await import("../src/lib/services/growth");
  // 60 sent per variant on distinct opportunities (unique opp+step in DB),
  // B clicks far more (significant on the click metric).
  const opps = await prisma.opportunity.createManyAndReturn({
    data: Array.from({ length: 120 }, (_, i) => ({
      companyId, campaignId, need: `ab-${stamp}-${i}`, status: "Contacted",
    })),
  });
  const rows: any[] = [];
  for (let i = 0; i < 60; i++) {
    rows.push({ direction: "Outbound", campaignId, companyId, opportunityId: opps[i].id, journeyStepId: "step-ab", abVariant: "A", toEmail: `a${i}@example.com`, subject: "A", status: "Delivered", sentAt: new Date() });
    rows.push({ direction: "Outbound", campaignId, companyId, opportunityId: opps[60 + i].id, journeyStepId: "step-ab", abVariant: "B", toEmail: `b${i}@example.com`, subject: "B", status: "Delivered", sentAt: new Date(), clickedAt: i < 30 ? new Date() : null });
  }
  await prisma.emailMessage.createMany({ data: rows });
  const results = await getAbResultsByStep(campaignId);
  assert.ok(results);
  const step = results!.steps.find((s: any) => s.stepId === "step-ab");
  assert.ok(step);
  assert.equal(step!.verdict.a.sent, 60);
  assert.equal(step!.verdict.b.sent, 60);
  assert.equal(step!.verdict.metric, "click");
  assert.equal(step!.verdict.suggestedWinner, "B");

  const before = await prisma.emailMessage.count({ where: { campaignId, subject: "A" } });
  const applied = await applyAbWinner(campaignId, "step-ab", { by: "test" });
  assert.equal(applied.ok, true);
  assert.equal((applied as any).loserStopped, "A");
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  const journeyStep = campaign.journey.steps.find((s: any) => s.id === "step-ab");
  assert.equal(journeyStep.subject, "موضوع B");
  assert.equal(journeyStep.abTest.enabled, false);
  const afterCount = await prisma.emailMessage.count({ where: { campaignId, subject: "A" } });
  assert.equal(afterCount, before); // existing messages untouched
});

maybe("hot task + notification are idempotent", async () => {
  const { maybeCreateHotTask } = await import("../src/lib/services/growth");
  await prisma.emailMessage.create({
    data: {
      direction: "Outbound", campaignId, companyId, opportunityId,
      toEmail: `growth-${stamp}@example.com`, subject: "عرض", status: "Clicked",
      sentAt: new Date(), openedAt: new Date(), clickedAt: new Date(),
      deliveryEvents: [{ type: "email.opened" }, { type: "email.opened" }, { type: "email.clicked" }, { type: "email.clicked" }, { type: "email.clicked" }],
    },
  });
  const first = await maybeCreateHotTask(opportunityId);
  const second = await maybeCreateHotTask(opportunityId);
  assert.equal(first, true);
  assert.equal(second, false);
  const notifs = await prisma.notification.count({ where: { companyId, kind: "hot_company" } });
  assert.equal(notifs, 1);
});

maybe("channel tasks lifecycle + unified stop on company reply path", async () => {
  const { createChannelTask, completeChannelTask, snoozeChannelTask, listChannelTasks, cancelChannelTasksFor } =
    await import("../src/lib/services/channel-tasks");
  const a = await createChannelTask({ channel: "call", title: "اتصال اختبار", companyId, opportunityId, dedupeKey: `test-call-${stamp}` });
  const dupe = await createChannelTask({ channel: "call", title: "اتصال اختبار", companyId, opportunityId, dedupeKey: `test-call-${stamp}` });
  assert.equal(a.created, true);
  assert.equal(dupe.created, false);
  const b = await createChannelTask({ channel: "whatsapp", title: "واتساب اختبار", instructions: "نص جاهز", companyId, opportunityId, dedupeKey: `test-wa-${stamp}` });
  const listed = await listChannelTasks({ companyId, status: "pending" });
  const wa = listed.find((t: any) => t.id === b.task.id);
  assert.match(wa!.actionLink!, /wa\.me\/9665551234567/);
  assert.equal((await snoozeChannelTask(a.task.id, new Date(Date.now() + 3600000))).ok, true);
  assert.equal((await completeChannelTask(a.task.id, "تم")).ok, true);
  const cancelled = await cancelChannelTasksFor({ companyId, reason: "ردّ العميل" });
  assert.ok(cancelled >= 1);
  const waAfter = await prisma.journeyTask.findUnique({ where: { id: b.task.id } });
  assert.equal(waAfter.status, "cancelled");
});

maybe("company stop/resume + summary", async () => {
  const { stopCompanyOutreach, resumeCompanyOutreach } = await import("../src/lib/services/opportunities");
  const { getCompanySummary } = await import("../src/lib/services/growth");
  await stopCompanyOutreach(companyId, "phone_followup", "test");
  let summary = await getCompanySummary(companyId);
  assert.equal(summary!.outreach.stopped, true);
  assert.ok(summary!.interest.factors.length >= 1);
  await resumeCompanyOutreach(companyId, "test");
  summary = await getCompanySummary(companyId);
  assert.equal(summary!.outreach.stopped, false);
});

maybe("saved replies CRUD + intent correction + inbox search + next task", async () => {
  const svc = await import("../src/lib/services/saved-replies");
  const created = await svc.createSavedReply({ label: `رد اختبار ${stamp}`, body: "نص الرد", intent: "price" });
  assert.equal(created.ok, true);
  const id = (created as any).reply.id;
  assert.equal((await svc.updateSavedReply(id, { body: "نص محدث" })).ok, true);
  assert.ok((await svc.listSavedReplies({ intent: "price" })).some((r: any) => r.id === id));

  const inbound = await prisma.emailMessage.create({
    data: {
      direction: "Inbound", companyId, opportunityId, campaignId,
      fromEmail: `growth-${stamp}@example.com`, toEmail: "info@nx.sa",
      subject: "Re: عرض", body: "كم السعر؟", status: "Received", receivedAt: new Date(),
      replyIntent: "price", replyIntentSource: "rule", raw: { _classification: "interested" },
    },
  });
  const { setReplyIntent, searchInbox, linkReplyToNextTask } = await import("../src/lib/services/emails");
  assert.equal((await setReplyIntent(inbound.id, "meeting", "test")).ok, true);
  const found = await searchInbox({ intent: "meeting", q: "السعر" });
  assert.ok(found.items.some((m: any) => m.id === inbound.id));
  const linked = await linkReplyToNextTask(inbound.id, {});
  assert.equal(linked.ok, true);
  assert.equal((await svc.deleteSavedReply(id)).ok, true);
});

maybe("pipeline move with activity + explained forecast", async () => {
  const { moveOpportunityStage, getPipelineForecast } = await import("../src/lib/services/pipeline");
  const moved = await moveOpportunityStage(opportunityId, "Meeting", { nextAction: "مكالمة عرض", by: "test" });
  assert.equal(moved.ok, true);
  const activity = await prisma.activity.findFirst({ where: { opportunityId, type: "status_change" }, orderBy: { createdAt: "desc" } });
  assert.match(activity.summary, /اجتماع/);
  const forecast = await getPipelineForecast({ campaignId });
  assert.ok(forecast.weightedSar > 0);
  assert.ok(forecast.byStage.length >= 1);
  const badWon = await moveOpportunityStage(opportunityId, "Won", {});
  assert.equal(badWon.ok, false); // outcome capture still enforced
});

maybe("booking: slots, conflict prevention, cancel, nurture exit", async () => {
  const booking = await import("../src/lib/services/booking");
  const subs = await import("../src/lib/services/subscribers");
  const slug = `test-${stamp}`;
  await booking.updateBookingSettings(slug, {
    enabled: true, durationMinutes: 30, minNoticeHours: 0, maxDaysAhead: 7, timezone: "Asia/Riyadh",
    weeklyHours: { "0": [["09:00", "17:00"]], "1": [["09:00", "17:00"]], "2": [["09:00", "17:00"]], "3": [["09:00", "17:00"]], "4": [["09:00", "17:00"]], "5": [["09:00", "17:00"]], "6": [["09:00", "17:00"]] },
  });
  const { slots } = await booking.getAvailableSlots(slug);
  assert.ok(slots.length > 0);
  const email = `book-${stamp}@example.com`;
  const sub = await subs.subscribe({ email, consent: true, consentSource: "test" });
  assert.equal(sub.ok, true);
  assert.equal((await subs.confirmSubscription((sub as any).confirmToken)).ok, true);
  const made = await booking.createBooking(slug, { name: "زائر", email, startsAt: slots[0].startsAt });
  assert.equal(made.ok, true);
  const conflict = await booking.createBooking(slug, { name: "ثاني", email: `book2-${stamp}@example.com`, startsAt: slots[0].startsAt });
  assert.equal(conflict.ok, false);
  const enrollment = await prisma.nurtureEnrollment.findFirst({ where: { subscriber: { email } } });
  assert.equal(enrollment.status, "exited");
  assert.equal(enrollment.exitReason, "booked");
  const reminder = await prisma.journeyTask.findFirst({ where: { dedupeKey: `booking-reminder:${(made as any).booking.id}` } });
  assert.ok(reminder);
  assert.equal((await booking.cancelBooking((made as any).booking.id, (made as any).cancelToken)).ok, true);
  await prisma.bookingSettings.deleteMany({ where: { slug } });
});

maybe("subscriber double opt-in: consent required, token expiry, nurture only confirmed", async () => {
  const subs = await import("../src/lib/services/subscribers");
  const email = `sub-${stamp}@example.com`;
  assert.equal((await subs.subscribe({ email, consent: false })).ok, false);
  const pending = await subs.subscribe({ email, consent: true, consentSource: "test", utm: { utm_campaign: `test-${stamp}` } });
  assert.equal(pending.ok, true);
  assert.equal((pending as any).status, "pending");
  const enrollPending = await subs.enrollNurture((pending as any).subscriberId);
  assert.equal(enrollPending.ok, false);
  assert.equal((await subs.confirmSubscription("wrong-token")).ok, false);
  assert.equal((await subs.confirmSubscription((pending as any).confirmToken)).ok, true);
  const visit = await subs.recordPageVisit({ path: "/landing/x", visitorKey: `v-${stamp}`, email: `growth-${stamp}@example.com`, utm: { campaign: `test-${stamp}`, source: "test" } });
  assert.equal(visit.companyId, companyId);
  const report = await subs.conversionReport(30);
  assert.ok(report.visits >= 1);
  assert.equal((await subs.unsubscribeSubscriber(email)).ok, true);
  const enrollment = await prisma.nurtureEnrollment.findFirst({ where: { subscriber: { email } } });
  assert.equal(enrollment.status, "exited");
});

maybe("triggers: rule with explicit source converts to task, deduped", async () => {
  const triggers = await import("../src/lib/services/triggers");
  const created = await triggers.createTriggerRule({ name: `قاعدة اختبار ${stamp}`, kind: "cr_expiry", source: "existing", withinDays: 60, action: "task" });
  assert.equal(created.ok, true);
  assert.equal((created as any).rule.source, "existing");
  assert.match((created as any).rule.sourceLabel, /موجودة/);
  const first = await triggers.evaluateTriggerRule((created as any).rule.id);
  assert.ok(first.created >= 1);
  const second = await triggers.evaluateTriggerRule((created as any).rule.id);
  assert.equal(second.created, 0); // deduped same day
  const events = await triggers.listTriggerEvents({ companyId });
  assert.ok(events.length >= 1);
  assert.equal(events[0].source, "existing");
  const manual = await triggers.recordManualTriggerFact(companyId, { tenderMatches: 2 });
  assert.equal(manual.ok, true);
  assert.equal((manual as any).source, "manual");
});

maybe("webhooks: endpoint secret encrypted, delivery + retry backoff, test send", async () => {
  const wh = await import("../src/lib/services/webhooks-out");
  const created = await wh.createWebhookEndpoint({ name: `اختبار ${stamp}`, url: `https://example.com/hook-${stamp}`, events: [`test.ping.${stamp}`] });
  assert.equal(created.ok, true);
  const row = await prisma.webhookEndpoint.findUnique({ where: { id: (created as any).endpoint.id } });
  assert.ok(!row.secretEncrypted.includes((created as any).secretOnce));
  let calls = 0;
  const flaky = async (url: string) => { if (!String(url).includes(`hook-${stamp}`)) return { ok: true, status: 200 }; calls++; return calls === 1 ? { ok: false, status: 500 } : { ok: true, status: 200 }; };
  const dispatched = await wh.dispatchWebhookEvent(`test.ping.${stamp}`, { hello: 1 }, flaky as any);
  assert.ok(dispatched.dispatched >= 1);
  const failed = await prisma.webhookDelivery.findFirst({ where: { endpointId: row.id, status: "failed" } });
  assert.ok(failed);
  assert.ok(failed.nextRetryAt > new Date());
  const retried = await wh.processDueWebhookDeliveries(new Date(Date.now() + 10 * 60000), flaky as any);
  assert.ok(retried.delivered >= 1);
  const tested = await wh.testWebhookEndpoint(row.id, (async () => ({ ok: true, status: 200 })) as any);
  assert.equal(tested.ok, true);
});

maybe("connectors: demo sync counts interested only, secrets masked", async () => {
  const conn = await import("../src/lib/services/connectors");
  await conn.saveConnector("brevo", { enabled: true, mode: "demo", config: { apiKey: "demo-key-9999" } });
  const listed = await conn.listConnectors();
  const brevo = listed.find((c: any) => c.provider === "brevo");
  assert.equal(brevo!.mode, "demo");
  assert.ok(!JSON.stringify(brevo).includes("demo-key-9999"));
  const testRes = await conn.testConnector("brevo");
  assert.equal(testRes.ok, true);
  const sync = await conn.syncInterested("brevo");
  assert.equal(sync.ok, true);
  assert.equal((sync as any).synced, 0); // demo sends nothing
  await conn.saveConnector("brevo", { enabled: false, mode: "demo" });
});

maybe("phone: demo test, call log with follow-up task", async () => {
  const phone = await import("../src/lib/services/phone");
  assert.equal((await phone.testPhoneProvider()).ok, true);
  const logged = await phone.logCall({ phone: "05551234567", companyId, opportunityId, outcome: "callback", summary: "طلب معاودة", transcript: "نص المكالمة" });
  assert.equal(logged.ok, true);
  assert.ok((logged as any).followupTaskId);
  const calls = await phone.listCallLogs({ companyId });
  assert.ok(calls.length >= 1);
  assert.equal(calls[0].outcomeLabel, "طلب معاودة الاتصال");
});

maybe("whatsapp: manual default refuses, demo needs opt-in + template outside window, webhook states + opt-out", async () => {
  const wa = await import("../src/lib/services/whatsapp-provider");
  const settings = await wa.getWhatsAppSettings();
  assert.equal(settings.mode, "manual");
  assert.equal(settings.enabled, false);
  const manual = await wa.sendWhatsAppMessage({ phone: "05551234567", body: "مرحبا", companyId });
  assert.equal(manual.ok, false);
  assert.equal((manual as any).fallback, "manual");

  await wa.saveWhatsAppSettings({ enabled: true, mode: "demo", provider: "meta" });
  try {
    const noOptIn = await wa.sendWhatsAppMessage({ phone: "05551234567", body: "مرحبا", companyId });
    assert.equal(noOptIn.ok, false);
    assert.match((noOptIn as any).error, /opt-in/);
    await wa.setWhatsAppOptIn("05551234567", true, { source: "test", companyId });
    const outsideWindow = await wa.sendWhatsAppMessage({ phone: "05551234567", body: "مرحبا", companyId });
    assert.equal(outsideWindow.ok, false);
    assert.match((outsideWindow as any).error, /24 ساعة/);
    const tpl = await wa.createWhatsAppTemplate({ name: `test_tpl_${stamp}`, language: "ar", body: "مرحباً {{1}}" });
    assert.equal(tpl.ok, true);
    const sent = await wa.sendWhatsAppMessage({ phone: "05551234567", templateName: `test_tpl_${stamp}`, templateLanguage: "ar", companyId, opportunityId });
    assert.equal(sent.ok, true);

    // Signed webhook: delivery state + inbound opt-out.
    await wa.saveWhatsAppSettings({ appSecret: "test-app-secret", verifyToken: "test-verify" });
    const { createHmac } = await import("crypto");
    const payload = JSON.stringify({
      entry: [{ changes: [{ value: {
        statuses: [{ id: (sent as any).providerMessageId, status: "delivered" }],
        messages: [{ id: `wamid-in-${stamp}`, from: "9665551234567", type: "text", text: { body: "إلغاء" } }],
      } }] }],
    });
    const sig = "sha256=" + createHmac("sha256", "test-app-secret").update(payload).digest("hex");
    assert.equal(await wa.verifyWhatsAppSignature(payload, sig), true);
    assert.equal(await wa.verifyWhatsAppSignature(payload, "sha256=deadbeef"), false);
    const handshake = await wa.verifyWhatsAppWebhook("subscribe", "test-verify", "challenge-1");
    assert.equal(handshake.ok, true);
    const applied = await wa.applyWhatsAppWebhook(JSON.parse(payload));
    assert.equal(applied.statuses, 1);
    assert.equal(applied.optOuts, 1);
    const optIn = await wa.getWhatsAppOptIn("05551234567");
    assert.equal(optIn!.status, "opted_out");
    const msg = await prisma.whatsAppMessage.findFirst({ where: { providerMessageId: (sent as any).providerMessageId } });
    assert.equal(msg.status, "delivered");
    await prisma.whatsAppTemplate.deleteMany({ where: { name: `test_tpl_${stamp}` } });
  } finally {
    await wa.saveWhatsAppSettings({ enabled: false, mode: "manual", provider: "meta" });
  }
});

maybe("journey builder: validate-before-save, add/reorder/remove, simulate", async () => {
  const jb = await import("../src/lib/services/journey-builder");
  const invalid = await jb.saveJourney(campaignId, {
    enabled: true,
    steps: [{ id: "x", trigger: { on: "clicked" }, action: "auto_send", channel: "whatsapp" } as any],
  });
  assert.equal(invalid.ok, false);
  const added = await jb.addJourneyStep(campaignId, {
    id: "step-call", name: "اتصال", trigger: { on: "opened" }, action: "queue", channel: "call", body: "اتصل",
  } as any);
  assert.equal(added.ok, true);
  const reordered = await jb.reorderJourneyStep(campaignId, "step-call", 0);
  assert.equal(reordered.ok, true);
  const current = await jb.getCampaignJourney(campaignId);
  assert.equal(current!.journey.steps![0].id, "step-call");
  const sim = await jb.simulateCampaignJourney(campaignId, ["replied"]);
  assert.ok(sim!.simulation.steps.every((s: any) => s.outcome === "exits"));
  assert.equal((await jb.removeJourneyStep(campaignId, "step-call")).ok, true);
});

maybe("deliverability center periods + trend + DNS with injected resolver", async () => {
  const dc = await import("../src/lib/services/deliverability-center");
  const center = await dc.getDeliverabilityCenter();
  assert.equal(center.trend30.length, 30);
  assert.ok(center.periods["30"].input.sent >= 120);
  const resolver = async (host: string) => {
    if (host === "nx.sa") return [["v=spf1 include:_spf.resend.com -all"]];
    if (host === "_dmarc.nx.sa") return [["v=DMARC1; p=none"]];
    if (host === "resend._domainkey.nx.sa") return [["v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQ"]];
    return [];
  };
  const dns = await dc.checkDomainDns("nx.sa", { resolveTxt: resolver });
  assert.equal(dns.ok, true);
  assert.equal((dns as any).overall, "warn"); // DMARC p=none
  assert.equal((dns as any).checks.find((c: any) => c.kind === "dkim").status, "ok");
});

maybe("human reply stops whole company: journeys, channel tasks, nurture", async () => {
  const { recordInbound } = await import("../src/lib/services/emails");
  const { createChannelTask } = await import("../src/lib/services/channel-tasks");
  await prisma.opportunity.update({ where: { id: opportunityId }, data: { journeyStatus: "active", status: "Contacted" } });
  await createChannelTask({ channel: "call", title: "مهمة قبل الرد", companyId, opportunityId, dedupeKey: `pre-reply-${stamp}` });
  const outbound = await prisma.emailMessage.create({
    data: {
      direction: "Outbound", campaignId, companyId, opportunityId,
      toEmail: `growth-${stamp}@example.com`, subject: "عرض أخير", status: "Delivered", sentAt: new Date(),
    },
  });
  const reply = await recordInbound({
    fromEmail: `growth-${stamp}@example.com`, toEmail: "info@nx.sa",
    subject: "Re: عرض أخير", body: "مهتمين، نبغى مكالمة",
  });
  assert.equal((reply as any).replyIntent, "meeting");
  const opp = await prisma.opportunity.findUnique({ where: { id: opportunityId } });
  assert.equal(opp.journeyStatus, "stopped");
  const task = await prisma.journeyTask.findUnique({ where: { dedupeKey: `pre-reply-${stamp}` } });
  assert.equal(task.status, "cancelled");
  void outbound;
});
