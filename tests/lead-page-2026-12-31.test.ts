import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { leadTabCounts, messageStatusStrip } from "../src/lib/lead-page";
import { parseLeadAnalysis, LEAD_ANALYSIS_INSTRUCTION } from "../src/lib/lead-analysis";

test("tab counts reconcile with contents, zero stays zero", () => {
  assert.deepEqual(
    leadTabCounts({ opportunities: 1, messagesTotal: 1, scheduled: 0 }),
    { opportunities: 1, messages: 1, scheduled: 0 },
  );
  const page = readFileSync("src/app/(app)/targeting/[id]/page.tsx", "utf8");
  assert.match(page, /label: "فرص العميل المحتمل"/);
  assert.doesNotMatch(page, /فرص هالعميل المحتمل/);
  assert.match(page, /count: tabCounts\.opportunities/);
  assert.match(page, /count: tabCounts\.messages/);
  assert.match(page, /count: tabCounts\.scheduled/);
  const tabs = readFileSync("src/components/ui/tabs-lite.tsx", "utf8");
  assert.match(tabs, /t\.count === 0/); // zero muted, still shown
});

test("status strip lights only recorded stages with timestamps", () => {
  const strip = messageStatusStrip({
    status: "Opened",
    sentAt: "2026-12-29T05:02:13Z",
    openedAt: "2026-12-30T04:31:18Z",
    deliveryEvents: [{ type: "email.delivered", at: "2026-12-29T05:02:20Z" }],
  });
  assert.deepEqual(strip.steps.map((s) => s.reached), [true, true, true, false, false]);
  assert.equal(strip.steps[0].at?.toISOString(), "2026-12-29T05:02:13.000Z");
  assert.equal(strip.terminal, null);
});

test("clicked and replied prove earlier stages; bounced is terminal", () => {
  const clicked = messageStatusStrip({ status: "Clicked", clickedAt: "2026-12-30T00:00:00Z" });
  assert.deepEqual(clicked.steps.map((s) => s.reached), [true, true, true, true, false]);
  const replied = messageStatusStrip({
    status: "Delivered", sentAt: "2026-12-29T00:00:00Z", repliedAt: "2026-12-30T00:00:00Z",
  });
  assert.equal(replied.steps[4].reached, true);
  const bounced = messageStatusStrip({
    status: "Bounced", sentAt: "2026-12-29T00:00:00Z", bouncedAt: "2026-12-29T00:01:00Z",
  });
  assert.match(bounced.terminal?.label ?? "", /ارتدت/);
  assert.deepEqual(bounced.steps.map((s) => s.reached), [true, false, false, false, false]);
  const complained = messageStatusStrip({ status: "Complained", sentAt: "2026-12-29T00:00:00Z" });
  assert.match(complained.terminal?.label ?? "", /اشتكى/);
});

test("unsent message shows honest not-sent label, no strip stages", () => {
  const draft = messageStatusStrip({ status: "Draft" });
  assert.match(draft.notSentLabel ?? "", /مسودة/);
  assert.ok(draft.steps.every((s) => !s.reached));
});

test("structured analysis parses into the four owner sections in order", () => {
  const view = parseLeadAnalysis(
    "وش الخطوة الجاية: نرسل أول رسالة بكرة.\nوضع العميل المحتمل: شركة مقاولات بالرياض.\nالفرصة اللي نقدمها له: موقع ولوحة تحكم.\nالأدلة المؤكدة: موقعهم الرسمي، تحققنا 29/12/2026.",
  );
  assert.deepEqual(view.sections.map((s) => s.title), [
    "وضع العميل المحتمل", "الفرصة اللي نقدمها له", "الأدلة المؤكدة", "وش الخطوة الجاية",
  ]);
  assert.equal(view.legacyText, null);
});

test("legacy outreach-style analysis is labelled, never rewritten", () => {
  const legacy = "اطلعنا على موقعكم بتاريخ 29 ديسمبر 2026 ولاحظنا تقدير تسجيلكم كمقاول كمو ميكانيكي.";
  const view = parseLeadAnalysis(legacy);
  assert.equal(view.legacyText, legacy);
  assert.equal(view.legacyIsOutreachStyle, true);
  assert.match(LEAD_ANALYSIS_INSTRUCTION, /موجهاً لنا/);
  const tools = readFileSync("src/lib/mcp/tools.ts", "utf8");
  assert.match(tools, /تحليل العميل المحتمل موجه لنا نحن/);
  const card = readFileSync("src/components/outreach/lead-analysis-card.tsx", "utf8");
  assert.match(card, /تحليل الذكاء الاصطناعي — موجه لنا/);
  assert.match(card, /الأدلة المؤكدة/);
  assert.match(card, /وش الخطوة الجاية/);
});
