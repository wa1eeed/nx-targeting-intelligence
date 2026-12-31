import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { REPLY_STOPPED_TEXT, CANCELLED_STEP_TEXT, isReplyStopped, displayNextAction } from "../src/lib/reply-stopped";
import { classifyReplyIntent } from "../src/lib/growth";
import { followupRecommendation } from "../src/lib/outreach";
import { journeyPositionFor, plannedJourneyTotal } from "../src/lib/message-journey-position";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("sticker text is exact and presence logic derives from existing data", () => {
  assert.equal(REPLY_STOPPED_TEXT, "وقفت المتابعة آلياً — رد العميل");
  assert.equal(CANCELLED_STEP_TEXT, "لن تُرسل — رد العميل");
  assert.equal(isReplyStopped({ status: "Replied" }), true);
  assert.equal(isReplyStopped({ status: "Contacted", journeyStatus: "stopped", hasInboundReply: true }), true);
  assert.equal(isReplyStopped({ status: "Contacted", journeyStatus: "stopped" }), false);
  assert.equal(isReplyStopped({ status: "Contacted", journeyStatus: "active" }), false);
  assert.equal(displayNextAction("رد المؤسس"), "يحتاج ردك");
});

test("sticker renders on every customer surface", () => {
  for (const f of [
    "src/app/(app)/opportunities/opportunity-card.tsx",
    "src/app/(app)/opportunities/[id]/page.tsx",
    "src/app/(app)/targeting/[id]/page.tsx",
    "src/app/(app)/messages/page.tsx",
    "src/app/(app)/inbox/page.tsx",
    "src/components/outreach/email-journey-panel.tsx",
    "src/components/outreach/outreach-control.tsx",
    "src/components/outreach/hot-board.tsx",
  ]) assert.match(read(f), /ReplyStoppedSticker/, f);
});

test("stage strip marks upcoming steps cancelled, not pending", () => {
  assert.match(read("src/components/ui/message-journey-position.tsx"), /CANCELLED_STEP_TEXT/);
  assert.match(read("src/components/outreach/message-status-strip.tsx"), /المراحل المشطوبة \{CANCELLED_STEP_TEXT\}/);
  assert.match(read("src/components/ui/email-pipeline.tsx"), /المراحل المشطوبة لن تُرسل — رد العميل/);
});

test("polite deferral classifies not_now, never meeting", () => {
  const inma = "نشكركم على تواصلكم. تم استلام عرضكم وحفظ بياناتكم لدينا، وسنتواصل معكم عند الحاجة لخدماتكم.";
  assert.equal(classifyReplyIntent(inma), "not_now");
  assert.equal(classifyReplyIntent(`${inma} يسعدنا مكالمة قصيرة لاستعراض التفاصيل`), "not_now");
});

test("one denominator: planned journey steps, stopped early labelled cancelled", () => {
  const steps = [
    { id: "a", trigger: { on: "clicked" } },
    { id: "b", trigger: { on: "no_open" } },
    { id: "c", trigger: { on: "no_reply" } },
  ] as any;
  assert.equal(plannedJourneyTotal(steps), 3);
  const pos = journeyPositionFor({
    email: { id: "e1", opportunityId: "o1", journeyStepId: null, status: "Delivered", sentAt: new Date(), createdAt: new Date() },
    siblings: [{ id: "e1", journeyStepId: null, status: "Delivered", sentAt: new Date(), createdAt: new Date() }],
    steps, journeyEnabled: true, journeyStopped: true, stoppedByReply: true,
  });
  assert.equal(pos.total, 3);
  assert.deepEqual(pos.remaining, []);
  assert.ok(pos.cancelledRemaining.length > 0);
});

test("a Replied opportunity is excluded from retarget attention", () => {
  assert.equal(followupRecommendation({ status: "Replied", followupAt: new Date(Date.now() - 86400000), daysSince: 40, awaitingReply: true }), null);
  const retarget = read("src/app/(app)/followups/retarget-section.tsx");
  assert.doesNotMatch(retarget, /"Contacted", "Replied"/);
  assert.match(read("src/lib/services/unified-queue.ts"), /notRepliedEmail/);
  assert.match(read("src/lib/services/journey.ts"), /notIn: \["Won", "Lost", "Replied"\]/);
});
