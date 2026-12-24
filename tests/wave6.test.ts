import { test } from "node:test";
import assert from "node:assert/strict";
import { landingPublishGate, claudeLandingRequest, shouldCountView, isBotUserAgent, validateLead, landingThumbnail, TEMPLATE_WHATSAPP } from "../src/lib/landing-gate";
import { defaultLandingHtml } from "../src/lib/landing-template";
import { socialDisplayState, canPublishNow, canCancelSchedule, defaultPrivacyLevel } from "../src/lib/social-state";
import { campaignReadiness, canActivate, missingRequired, validateCampaignNumbers, DEFAULT_MIN_QUALIFICATION } from "../src/lib/campaign-readiness";
import { companyNextStep } from "../src/lib/company-next-step";

test("landing gate blocks the starter template verbatim", () => {
  const gate = landingPublishGate({ title: "صفحة", html: defaultLandingHtml("صفحة") });
  assert.equal(gate.ok, false);
  assert.ok(gate.blockers.some((b) => b.includes("قالباً")));
  assert.ok(gate.blockers.some((b) => b.includes("واتساب")));
});

test("landing gate blocks empty and whatsapp-placeholder, passes real content", () => {
  assert.equal(landingPublishGate({ title: "x", html: "" }).ok, false);
  const real = `<div><h1>نظام تتبع الأسطول لشركات النقل السعودية</h1><p>${"محتوى حقيقي موثق عن الخدمة وفوائدها للعميل. ".repeat(6)}</p><a href="https://wa.me/${TEMPLATE_WHATSAPP}">واتساب</a></div>`;
  assert.equal(landingPublishGate({ title: "تتبع", html: real }).ok, false);
  assert.equal(landingPublishGate({ title: "تتبع", html: real.replace(TEMPLATE_WHATSAPP, "966500000000") }).ok, true);
});

test("claude landing request carries the id and slug", () => {
  const req = claudeLandingRequest({ id: "abc123", slug: "fleet", title: "أسطول", campaignId: "c1" });
  assert.ok(req.includes("abc123") && req.includes("/landing/fleet") && req.includes("c1"));
});

test("view counting dedupes and blocks bots", () => {
  const now = 1_000_000_000_000;
  assert.equal(isBotUserAgent("Googlebot/2.1"), true);
  assert.equal(isBotUserAgent(""), true);
  assert.equal(shouldCountView({ userAgent: "Mozilla/5.0 Safari", now }), true);
  assert.equal(shouldCountView({ userAgent: "Mozilla/5.0 Safari", lastCountedAt: now - 3600e3, now }), false);
  assert.equal(shouldCountView({ userAgent: "Mozilla/5.0 Safari", lastCountedAt: now - 7 * 3600e3, now }), true);
  assert.equal(shouldCountView({ userAgent: "facebookexternalhit/1.1", now }), false);
});

test("lead validation: honeypot, contact required, email shape", () => {
  assert.equal(validateLead({ name: "سارة", email: "s@x.sa", honeypot: "spam" }).ok, false);
  assert.equal(validateLead({ name: "سارة" }).ok, false);
  assert.equal(validateLead({ name: "سارة", email: "bad" }).ok, false);
  const ok = validateLead({ name: " سارة ", phone: "+966 55 000 0000" });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.lead.name, "سارة");
});

test("thumbnail picks first image", () => {
  assert.equal(landingThumbnail('<p>x</p><img src="https://a/b.png">'), "https://a/b.png");
  assert.equal(landingThumbnail("<p>لا صور</p>"), null);
});

test("social: future-scheduled is never ready/publishable", () => {
  const future = new Date(Date.now() + 3600e3);
  assert.equal(socialDisplayState({ status: "ready", scheduledAt: future }), "scheduled");
  assert.equal(socialDisplayState({ status: "scheduled", scheduledAt: future }), "scheduled");
  assert.equal(socialDisplayState({ status: "scheduled", externalId: "pub1" }), "processing");
  assert.equal(socialDisplayState({ status: "ready" }), "ready");
  assert.equal(socialDisplayState({ status: "failed" }), "failed");
  assert.equal(canPublishNow("scheduled"), false);
  assert.equal(canPublishNow("processing"), false);
  assert.equal(canPublishNow("published"), false);
  assert.equal(canPublishNow("ready"), true);
  assert.equal(canPublishNow("failed"), true);
  assert.equal(canCancelSchedule("scheduled"), true);
});

test("social privacy defaults private, never public", () => {
  assert.equal(defaultPrivacyLevel(["PUBLIC_TO_EVERYONE", "SELF_ONLY"]), "SELF_ONLY");
  assert.equal(defaultPrivacyLevel([]), "SELF_ONLY");
});

test("campaign readiness: draft always, activation gated", () => {
  assert.equal(canActivate({ name: "حملة" }), false);
  assert.deepEqual(missingRequired({ name: "حملة" }).map((i) => i.key), ["product", "target", "criteria"]);
  assert.equal(canActivate({ name: "ح", product: "p", targetDescription: "t", targetingCriteria: "c" }), true);
  assert.ok(campaignReadiness({}).every((i) => i.label));
  assert.equal(DEFAULT_MIN_QUALIFICATION, 50);
});

test("campaign number/window validation", () => {
  assert.ok(validateCampaignNumbers({ windowStart: "17:00", windowEnd: "09:00" }).length);
  assert.ok(validateCampaignNumbers({ campaignDailyLimit: -1 }).length);
  assert.ok(validateCampaignNumbers({ minQualification: 101 }).length);
  assert.ok(validateCampaignNumbers({ companiesPerRun: 0 }).length);
  assert.deepEqual(validateCampaignNumbers({ windowStart: "09:00", windowEnd: "17:00", campaignDailyLimit: 20, minQualification: 50 }), []);
});

test("company next step by state", () => {
  assert.equal(companyNextStep({ archived: true, hasEmail: true, opportunities: [] }).kind, "archived");
  assert.equal(companyNextStep({ outreachStoppedAt: new Date(), hasEmail: true, opportunities: [] }).kind, "stopped");
  assert.equal(companyNextStep({ hasEmail: false, opportunities: [] }).kind, "add-email");
  assert.equal(companyNextStep({ hasEmail: true, opportunities: [{ status: "Replied" }] }).kind, "reply");
  assert.equal(companyNextStep({ hasEmail: true, opportunities: [{ status: "Qualified" }] }).kind, "draft");
  assert.equal(companyNextStep({ hasEmail: true, opportunities: [] }).kind, "opportunity");
  assert.equal(companyNextStep({ hasEmail: true, opportunities: [{ status: "Contacted" }] }).kind, "followup");
});
