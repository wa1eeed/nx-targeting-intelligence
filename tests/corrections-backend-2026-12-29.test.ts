import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  validateEmailSyntax,
  checkDomainMx,
  evaluateBounceGuard,
  evaluateDomainBounceBlock,
  classifyProviderError,
  GATE_REASON_AR,
  BOUNCE_GUARD,
  DOMAIN_BOUNCE_BLOCK,
  type MxResolver,
} from "../src/lib/services/email-gate";
import { recordedFailureError, classifyFailedRow } from "../src/lib/services/requeue";
import { detectTestCompany, isTestName } from "../src/lib/services/test-data";
import { resolveHotContact } from "../src/lib/growth";
import { isGateHold, canReleaseHold, isHeld, holdReasonAr } from "../src/lib/services/campaign-gates";
import { isAutoDispatchEligible } from "../src/lib/services/scheduling";

// ── 1) Pre-send recipient gate ─────────────────────────────────────────────

test("gate syntax: strict address shape, dot/label/TLD abuse rejected", () => {
  assert.equal(validateEmailSyntax("Sales@Example.COM.sa").ok, true);
  assert.equal(validateEmailSyntax("sales@company.com").domain, "company.com");
  for (const bad of [
    "", "no-at-sign", "a@@b.com", "a@b", "a@b.c", ".a@b.com", "a.@b.com",
    "a..b@c.com", "a@-b.com", "a@b-.com", "a@b..com", "a b@c.com",
    "a@b_com.com", `${"x".repeat(65)}@b.com`,
  ]) {
    assert.equal(validateEmailSyntax(bad).ok, false, bad);
  }
});

const resolver = (mx: any, a: any): MxResolver => ({
  resolveMx: async () => { if (mx instanceof Error) throw mx; return mx; },
  resolve4: async () => { if (a instanceof Error) throw a; return a; },
});
const dnsErr = (code: string) => Object.assign(new Error(code), { code });

test("gate MX: records ok, implicit MX ok, confirmed NXDOMAIN only blocks", async () => {
  assert.equal(await checkDomainMx("mx-ok.example", resolver([{ exchange: "mail.x", priority: 10 }], [])), "ok");
  // No MX but an A record = implicit MX, deliverable.
  assert.equal(await checkDomainMx("implicit.example", resolver(dnsErr("ENODATA"), ["1.2.3.4"])), "ok");
  // Both lookups ENOTFOUND = confirmed NXDOMAIN.
  assert.equal(await checkDomainMx("dead.example", resolver(dnsErr("ENOTFOUND"), dnsErr("ENOTFOUND"))), "nxdomain");
  // MX says NXDOMAIN but A exists → not confirmed dead.
  assert.equal(await checkDomainMx("half.example", resolver(dnsErr("ENOTFOUND"), ["1.2.3.4"])), "ok");
});

test("gate MX: DNS failure alone never blocks (no-DNS environment stays sendable)", async () => {
  for (const code of ["ETIMEOUT", "ESERVFAIL", "ECONNREFUSED", "EAI_AGAIN"]) {
    assert.equal(
      await checkDomainMx(`unknown-${code.toLowerCase()}.example`, resolver(dnsErr(code), dnsErr(code))),
      "unknown",
      code,
    );
  }
});

test("delivery stop: >5% over 7d blocks only with a real sample (>=50)", () => {
  assert.equal(BOUNCE_GUARD.minSample, 50);
  assert.equal(BOUNCE_GUARD.maxRatePct, 5);
  // 13/162 = 8% — the live 2026-12-29 state — blocks automated sending.
  const live = evaluateBounceGuard({ sent: 162, bounced: 13 });
  assert.equal(live.blocked, true);
  assert.equal(live.bounceRatePct, 8);
  assert.match(live.reasonAr ?? "", /أوقفنا كل الرسائل التلقائية/);
  assert.ok((live.nextStepAr ?? "").length > 10);
  // Exactly 5% does not block (rule is strictly greater).
  assert.equal(evaluateBounceGuard({ sent: 100, bounced: 5 }).blocked, false);
  assert.equal(evaluateBounceGuard({ sent: 100, bounced: 6 }).blocked, true);
  // Small sample noise never blocks: 1/10 = 10% but sample < 50.
  assert.equal(evaluateBounceGuard({ sent: 10, bounced: 1 }).blocked, false);
  assert.equal(evaluateBounceGuard({ sent: 49, bounced: 49 }).blocked, false);
  assert.equal(evaluateBounceGuard({ sent: 0, bounced: 0 }).blocked, false);
});

test("domain bounce block: >=3 bounces AND >=50% of dispatched in 90d", () => {
  assert.equal(DOMAIN_BOUNCE_BLOCK.minBounces, 3);
  assert.equal(evaluateDomainBounceBlock({ dispatched: 4, bounced: 3 }), true);
  assert.equal(evaluateDomainBounceBlock({ dispatched: 6, bounced: 3 }), true); // exactly 50%
  // One bad address at a healthy domain never blocks the domain.
  assert.equal(evaluateDomainBounceBlock({ dispatched: 100, bounced: 3 }), false);
  assert.equal(evaluateDomainBounceBlock({ dispatched: 2, bounced: 2 }), false); // <3 bounces
  assert.equal(evaluateDomainBounceBlock({ dispatched: 0, bounced: 0 }), false);
});

test("gate reasons all carry Arabic label + next step", () => {
  for (const [code, copy] of Object.entries(GATE_REASON_AR)) {
    assert.ok(copy.label.length > 5, code);
    assert.ok(copy.nextStep.length > 10, code);
    assert.notEqual(holdReasonAr(code), "واقفة — شوف تفاصيل الرسالة", code);
  }
});

test("gate hold: held until owner releases, release is safe (gate re-checks)", () => {
  for (const code of ["recipient_bounced_before", "domain_nxdomain", "suppressed_domain", "domain_bounce_blocked"]) {
    assert.equal(isGateHold(code), true, code);
    assert.equal(isHeld({ sendHoldReason: code, holdUntil: null }), true, code);
    assert.equal(canReleaseHold({ status: "Approved", sendHoldReason: code }), true, code);
  }
  assert.equal(isGateHold("closing_held"), false);
});

// ── 2) Structural-failure classification + requeue ─────────────────────────

test("provider errors: structural vs transient vs recipient vs unknown", () => {
  // The exact 2026-12-29 failure class.
  const domain = classifyProviderError("The server.nx.sa domain is not verified. Please, add and verify your domain on https://resend.com/domains");
  assert.equal(domain.kind, "structural");
  assert.equal(domain.code, "domain_not_verified");
  assert.equal(domain.requeueable, true);

  assert.equal(classifyProviderError("Invalid API key").code, "invalid_api_key");
  assert.equal(classifyProviderError("RESEND_API_KEY not configured").kind, "structural");
  assert.equal(classifyProviderError("provider_not_configured").kind, "structural");
  assert.equal(classifyProviderError("no_from_address").code, "invalid_from_address");
  assert.equal(classifyProviderError("You have exceeded your daily quota").kind, "structural");

  const rate = classifyProviderError("Too many requests: rate limit exceeded");
  assert.equal(rate.kind, "transient");
  assert.equal(rate.requeueable, false);
  assert.equal(classifyProviderError("fetch failed: ECONNRESET").kind, "transient");

  const recipient = classifyProviderError("Invalid `to` field: recipient email address is invalid");
  assert.equal(recipient.kind, "recipient");

  const unknown = classifyProviderError("something entirely new happened");
  assert.equal(unknown.kind, "unknown");
  assert.equal(unknown.requeueable, false); // never silently requeueable
});

test("requeue: pre-classification rows classify from recorded deliveryEvents", () => {
  const legacyRow = {
    originalFailure: null,
    failureKind: null,
    deliveryEvents: [
      { type: "send_failed", attempt: 4, error: "The server.nx.sa domain is not verified." },
    ],
  };
  assert.match(recordedFailureError(legacyRow) ?? "", /not verified/);
  assert.equal(classifyFailedRow(legacyRow).kind, "structural");
  assert.equal(classifyFailedRow({ deliveryEvents: [] }).kind, "unknown");
  // originalFailure wins over later events (first error preserved).
  assert.equal(
    recordedFailureError({ originalFailure: "first error", deliveryEvents: [{ type: "send_failed", error: "later" }] }),
    "first error",
  );
});

test("requeue: explicit structural requeue bypasses since-gate, nothing else", () => {
  const cfg = { masterAutoSend: true, autoSendApproved: true, autoSendApprovedSince: "2026-12-29T00:00:00Z" };
  const old = { status: "Approved", approvedAt: "2026-12-28T00:00:00Z", contentGenerated: true };
  assert.equal(isAutoDispatchEligible(old, cfg), false); // backlog never bursts
  assert.equal(
    isAutoDispatchEligible({ ...old, requeueCount: 1, failureKind: "structural", sentAt: null }, cfg),
    true,
  );
  // Already-sent or non-structural rows get no bypass.
  assert.equal(
    isAutoDispatchEligible({ ...old, requeueCount: 1, failureKind: "structural", sentAt: "2026-12-28T01:00:00Z" }, cfg),
    false,
  );
  assert.equal(
    isAutoDispatchEligible({ ...old, requeueCount: 1, failureKind: "transient", sentAt: null }, cfg),
    false,
  );
  // Master switch off stops everything, requeue included.
  assert.equal(
    isAutoDispatchEligible({ ...old, requeueCount: 1, failureKind: "structural", sentAt: null }, { ...cfg, masterAutoSend: false }),
    false,
  );
});

// ── 3) Test-data flag ───────────────────────────────────────────────────────

test("test detection: explicit test name or known owner email only", () => {
  assert.equal(isTestName("شركة اختبار", null), true);
  assert.equal(isTestName(null, "Test Company"), true);
  assert.equal(isTestName(null, "Testing Co"), true);
  assert.equal(isTestName("شركة المقاولات", "Latest Construction"), false); // 'test' inside a word
  assert.equal(isTestName("شركة حقيقية", "Real Co"), false);

  const owners = ["owner@example.com"];
  assert.deepEqual(
    detectTestCompany({ nameEn: "Real Co", email: "Owner@Example.com" }, owners),
    { isTest: true, reason: "auto:owner_email" },
  );
  assert.equal(
    detectTestCompany({ nameEn: "Real Co", contactEmails: [{ value: "owner@example.com" }] }, owners).isTest,
    true,
  );
  assert.equal(
    detectTestCompany({ nameEn: "Real Co", email: "sales@realco.example" }, owners).isTest,
    false,
  );
});

// ── 5) Hot company without a number ─────────────────────────────────────────

test("hot contact: completed from contacts, missing named, search precedes call", () => {
  // Company has nothing; a verified contact has the mobile.
  const fromContact = resolveHotContact(
    { phone: null, mobile: null, whatsapp: null },
    [{ name: "أبو فهد", mobile: "0551234567", verifiedAt: new Date() }],
  );
  assert.equal(fromContact.phone, "0551234567");
  assert.equal(fromContact.whatsapp, "0551234567");
  assert.equal(fromContact.needsNumberSearch, false);
  assert.match(fromContact.source, /^contact:/);
  assert.ok(fromContact.whatsappLink?.startsWith("https://wa.me/966"));

  // wa.me link alone is a usable WhatsApp route.
  const fromLink = resolveHotContact({ whatsappLink: "https://wa.me/966551234567" }, []);
  assert.equal(fromLink.whatsapp, "966551234567");
  assert.equal(fromLink.needsNumberSearch, false);
  assert.deepEqual(fromLink.missing, ["phone"]);

  // Ineligible contact channels are skipped.
  const ineligible = resolveHotContact({}, [
    { name: "x", mobile: "0551234567", phoneEligibility: "Ineligible", whatsappEligibility: "Unsubscribed" },
  ]);
  assert.equal(ineligible.needsNumberSearch, true);

  // Nothing anywhere: explicit missing + number-search first.
  const none = resolveHotContact({ phone: "", mobile: null, whatsapp: null, contactPhones: [] }, []);
  assert.equal(none.needsNumberSearch, true);
  assert.deepEqual(none.missing, ["phone", "whatsapp"]);
  assert.equal(none.source, "none");
  assert.match(none.nextStepAr, /ابحث عن رقمها/);
});

// ── Wiring contracts (the gate/requeue/test rules live in the real paths) ──

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("wiring: gate + bounce guard run inside checkEligibility (real send path)", () => {
  const emails = read("src/lib/services/emails.ts");
  assert.match(emails, /verifyRecipientBeforeSend\(email/);
  assert.match(emails, /bounce_guard_stop/);
  assert.match(emails, /classifyProviderError\(res\.error\)/);
  assert.match(emails, /structural_failure/);
  // Owner limits/window/approval are not lowered by the gate.
  assert.doesNotMatch(emails, /globalDailyLimit\s*=\s*|windowStart\s*=/);
});

test("wiring: dispatcher stops batch on structural failure, queue shows it", () => {
  const journey = read("src/lib/services/journey.ts");
  assert.match(journey, /"bounce_guard_stop", "domain_not_verified"/);
  assert.match(journey, /requeueCount: \{ gt: 0 \}, failureKind: "structural"/);
  const queue = read("src/lib/services/unified-queue.ts");
  assert.match(queue, /structural_failure/);
  assert.match(queue, /أعد الإدراج بعد إصلاح السبب/);
});

test("wiring: test data excluded from stats/hot/queue/followups by default", () => {
  for (const p of [
    "src/lib/services/stats.ts",
    "src/lib/services/growth.ts",
    "src/lib/services/unified-queue.ts",
    "src/lib/services/opportunities.ts",
    "src/lib/services/companies.ts",
    "src/lib/services/deliverability-center.ts",
    "src/lib/services/channel-tasks.ts",
  ]) {
    assert.match(read(p), /NOT_TEST|testCompanyIds/, p);
  }
  // Explicit filter exists in the listing services.
  assert.match(read("src/lib/services/companies.ts"), /onlyTest/);
  assert.match(read("src/lib/services/opportunities.ts"), /includeTest/);
  assert.match(read("src/lib/services/growth.ts"), /includeTest/);
});

test("wiring: hot task searches for a number before any call escalation", () => {
  const growth = read("src/lib/services/growth.ts");
  assert.match(growth, /needsNumberSearch/);
  assert.match(growth, /channel: "number_search"/);
  assert.match(growth, /عميل ساخن بلا رقم/);
  assert.match(growth, /opp\.company\?\.isTest/);
});

test("wiring: MCP exposes gate/requeue/test/dispatcher + fixed activity images", () => {
  const tools = read("src/lib/mcp/tools.ts");
  for (const name of [
    "verify_recipient_email", "get_bounce_guard", "list_structural_failures",
    "requeue_structural_failures", "set_company_test_flag", "tag_known_test_data",
    "get_dispatcher_status", "set_dispatcher", "run_dispatcher_tick",
  ]) {
    assert.match(tools, new RegExp(`name: "${name}"`), name);
  }
  assert.match(tools, /getActivityImagesCatalog/);
  assert.match(tools, /totalCandidates/);
});

test("migration: additive only, conservative backfills, no drops", () => {
  const sql = read("prisma/migrations/20261229160000_email_gate_requeue_test_data/migration.sql");
  assert.doesNotMatch(sql, /DROP\s+(TABLE|COLUMN)/i);
  assert.doesNotMatch(sql, /DELETE\s+FROM/i);
  assert.match(sql, /ADD COLUMN "isTest" BOOLEAN NOT NULL DEFAULT false/);
  assert.match(sql, /auto:name_test/);
  assert.match(sql, /domain_not_verified/);
});
