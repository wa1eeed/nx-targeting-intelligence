import { test } from "node:test";
import assert from "node:assert/strict";
import { abAssign, abVerdict, interestScore, deliverabilityHealth, suppressionKind, SUPPRESSION_REASON_AR, classifyReplyIntent, weightedForecast, evaluateSaudiTriggers, SAVED_REPLIES, verifyWebhookSignature, callLink, whatsappLink } from "../src/lib/growth";
import { createHmac } from "crypto";

test("A/B assignment is deterministic and respects split edges", () => {
  assert.equal(abAssign("opp1:step1", 50), abAssign("opp1:step1", 50));
  assert.equal(abAssign("anything", 0), "A");
  assert.equal(abAssign("anything", 100), "B");
  const many = Array.from({ length: 1000 }, (_, i) => abAssign(`opp${i}:s`, 50));
  const bShare = many.filter((v) => v === "B").length / 10;
  assert.ok(bShare > 40 && bShare < 60, `B share ${bShare}%`);
});

test("A/B verdict needs evidence and judges reply before click", () => {
  const early = abVerdict({ sent: 10, clicked: 5, replied: 2 }, { sent: 10, clicked: 0, replied: 0 });
  assert.equal(early.winner, null);
  const v = abVerdict({ sent: 100, clicked: 10, replied: 1 }, { sent: 100, clicked: 6, replied: 4 });
  assert.equal(v.winner, null); // below computed minimum sample — no early winner (2027-01-01)
  assert.equal(v.metric, "reply"); // reply judged before click
});

test("interest score: click+opens is hot, bounce/complaint stops, decay applies", () => {
  const hot = interestScore({ opens: 3, clicks: 1, replies: 0, interestedReply: false, lastEventAt: new Date() });
  assert.equal(hot.level, "hot");
  assert.equal(interestScore({ opens: 5, clicks: 2, replies: 0, interestedReply: false, bounced: true }).level, "stopped");
  assert.equal(interestScore({ opens: 0, clicks: 0, replies: 0, interestedReply: false }).level, "cold");
  const old = interestScore({ opens: 3, clicks: 1, replies: 0, interestedReply: false, lastEventAt: new Date(Date.now() - 40 * 86400000) });
  assert.ok(old.score < hot.score);
});

test("deliverability thresholds", () => {
  assert.equal(deliverabilityHealth({ sent: 0, delivered: 0, bounced: 0, complained: 0, unsubscribed: 0 }).level, "no_data");
  assert.equal(deliverabilityHealth({ sent: 1000, delivered: 980, bounced: 10, complained: 0, unsubscribed: 2 }).level, "good");
  assert.equal(deliverabilityHealth({ sent: 1000, delivered: 900, bounced: 60, complained: 0, unsubscribed: 0 }).level, "danger");
  assert.equal(deliverabilityHealth({ sent: 1000, delivered: 990, bounced: 5, complained: 2, unsubscribed: 0 }).level, "watch");
});

test("reply intent classification", () => {
  assert.equal(classifyReplyIntent("كم السعر؟"), "price");
  assert.equal(classifyReplyIntent("نبغى مكالمة بكرة"), "meeting");
  assert.equal(classifyReplyIntent("عندنا نظام حالياً"), "has_solution");
  assert.equal(classifyReplyIntent("غير مهتم شكراً"), "not_interested");
  assert.equal(classifyReplyIntent("ارسل التفاصيل"), "details");
  assert.ok(SAVED_REPLIES.length >= 6);
});

test("weighted forecast excludes won/lost", () => {
  const f = weightedForecast([
    { status: "Quote", valueSar: 10000 }, { status: "Replied", valueSar: 4900 },
    { status: "Won", valueSar: 99999 }, { status: "Lost", valueSar: 99999 },
  ]);
  assert.equal(f.openCount, 2);
  assert.equal(f.pipelineSar, 14900);
  assert.equal(f.weightedSar, Math.round(10000 * 0.7 + 4900 * 0.3));
});

test("Saudi triggers window", () => {
  const now = new Date("2026-12-29T00:00:00Z");
  const t = evaluateSaudiTriggers({ commercialRegExpiresAt: "2027-01-20", tenderMatches: 2, licenseExpiresAt: "2028-01-01" }, now);
  assert.deepEqual(t.map((x) => x.kind).sort(), ["cr_expiry", "tender_match"]);
});

test("webhook signature + call/whatsapp links", () => {
  const body = JSON.stringify({ type: "saudi_trigger" });
  const sig = createHmac("sha256", "s3cret").update(body).digest("hex");
  assert.equal(verifyWebhookSignature("s3cret", body, `sha256=${sig}`), true);
  assert.equal(verifyWebhookSignature("s3cret", body, "sha256=deadbeef"), false);
  assert.equal(verifyWebhookSignature("", body, sig), false);
  assert.equal(callLink("0555 123 4567"), "tel:05551234567");
  assert.equal(callLink("123"), null);
  assert.match(whatsappLink("05551234567")!, /wa\.me\/9665551234567/);
});


test("suppression reasons: only a real unsubscribe counts as unsubscribed", () => {
  // Live 2026-12-30 list: 39 bounced + 1 complained + 1 unsubscribe = 41
  // suppressed, but exactly one person unsubscribed.
  const reasons = [...Array(39).fill("email.bounced"), "email.complained", "unsubscribe"];
  assert.equal(reasons.filter((r) => suppressionKind(r) === "unsubscribed").length, 1);
  assert.equal(suppressionKind("email.bounced"), "bounced");
  assert.equal(suppressionKind("email.complained"), "complained");
  assert.equal(suppressionKind("manual"), "manual");
  assert.equal(SUPPRESSION_REASON_AR.unsubscribed, "ألغى اشتراكه");
  assert.equal(SUPPRESSION_REASON_AR.bounced, "ارتدت رسالته");
});
