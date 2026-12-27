import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  holdReasonAr, isHeld, canReleaseHold, classifyQueueLane, selectBulkApprovable,
  journeyStopHoldReason, isJourneyStoppedHold, JOURNEY_STOPPED_HOLD_REASONS,
} from "../src/lib/services/campaign-gates";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner 2026-12-27 (Asas Projects card): "وقفت المتابعة لأن العميل رد أو
// ارتدت الرسالة أو اشتكى أو ألغى الاشتراك" — which one? The events were
// linked (bounce webhook) but the stored hold reason discarded the kind.

test("each stop kind has its own exact Arabic label, never the generic list", () => {
  assert.equal(holdReasonAr("journey_stopped_replied"), "وقفت المتابعة لأن العميل رد علينا");
  assert.equal(holdReasonAr("journey_stopped_bounced"), "وقفت المتابعة لأن رسالتنا ارتدت وما وصلت");
  assert.equal(holdReasonAr("journey_stopped_complained"), "وقفت المتابعة لأن العميل اشتكى على الرسالة");
  assert.equal(holdReasonAr("journey_stopped_unsubscribed"), "وقفت المتابعة لأن العميل ألغى الاشتراك");
  assert.match(holdReasonAr("journey_stopped_suppressed"), /الممنوعين/);
  // Legacy generic rows say honestly that the kind was not recorded.
  assert.equal(holdReasonAr("journey_stopped"), "وقفت المتابعة وسبب التوقف مو مسجل");
  for (const code of JOURNEY_STOPPED_HOLD_REASONS)
    assert.doesNotMatch(holdReasonAr(code), /رد أو ارتدت/);
});

test("stop events map to exact codes; unknown is never guessed", () => {
  assert.equal(journeyStopHoldReason("ردّ العميل"), "journey_stopped_replied");
  assert.equal(journeyStopHoldReason("ارتداد"), "journey_stopped_bounced");
  assert.equal(journeyStopHoldReason("email.bounced"), "journey_stopped_bounced");
  assert.equal(journeyStopHoldReason("شكوى"), "journey_stopped_complained");
  assert.equal(journeyStopHoldReason("email.complained"), "journey_stopped_complained");
  assert.equal(journeyStopHoldReason("unsubscribe"), "journey_stopped_unsubscribed");
  assert.equal(journeyStopHoldReason("إلغاء اشتراك/منع"), "journey_stopped_unsubscribed");
  assert.equal(journeyStopHoldReason("manual"), "journey_stopped_suppressed");
  assert.equal(journeyStopHoldReason(undefined), "journey_stopped");
  assert.equal(journeyStopHoldReason("something else"), "journey_stopped");
});

test("exactness cannot make a stopped draft sendable: every variant stays held, unreleasable, held-lane, bulk-excluded", () => {
  const past = new Date(Date.now() - 86400000);
  for (const code of JOURNEY_STOPPED_HOLD_REASONS) {
    assert.equal(isJourneyStoppedHold(code), true, code);
    assert.equal(isHeld({ sendHoldReason: code, holdUntil: past }), true, code);
    assert.equal(canReleaseHold({ status: "Draft", sendHoldReason: code }), false, code);
    assert.equal(
      classifyQueueLane({ status: "Approved", contentGenerated: true, sendHoldReason: code, holdUntil: past }),
      "held", code);
    const bulk = selectBulkApprovable([{
      id: "x", status: "Draft", contentGenerated: true, sendHoldReason: code,
      campaignStatus: "Active", campaignMode: "RestrictedAutoSend",
    } as any]);
    assert.equal(bulk.selected.length, 0, code);
    assert.equal(bulk.excluded[0].reason, code, code);
  }
});

test("stop paths store the exact kind and legacy rows backfill from actual events", () => {
  const journey = read("src/lib/services/journey.ts");
  assert.match(journey, /sendHoldReason: journeyStopHoldReason\(reason\)/);
  assert.match(journey, /journey_stopped_complained" : "journey_stopped_bounced"/);
  assert.match(journey, /journey_stopped_replied" : "journey_stopped_suppressed"/);
  const emails = read("src/lib/services/emails.ts");
  assert.match(emails, /sendHoldReason: journeyStopHoldReason\(reason\)/);
  assert.match(emails, /holdPendingForRecipient\(e, reason\)/);
  assert.match(emails, /isJourneyStoppedHold\(\(email as any\)\.sendHoldReason\)/);
  const migration = read("prisma/migrations/20261227120000_exact_journey_stop_reason/migration.sql");
  for (const kind of ["complained", "bounced", "replied", "unsubscribed", "suppressed"])
    assert.ok(migration.includes(`journey_stopped_${kind}`), kind);
  assert.match(migration, /e\."status" = 'Bounced'/);
  assert.match(migration, /e\."direction" = 'Inbound'/);
});
