import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

/** Surface gate for the outreach UI sections (followups / inbox /
 *  opportunities / company / campaign journey): every promised control
 *  exists in the shipped source, wired to the backend contracts, with
 *  manual-only WhatsApp and A/B off by default. */

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

test("followups: hot board explains factors, last event, next step, manual links", () => {
  const hot = read("src/components/outreach/hot-board.tsx");
  assert.match(hot, /searchHotCompanies/);
  assert.match(hot, /interest\.factors/);
  assert.match(hot, /آخر حدث/);
  assert.match(hot, /الخطوة المقترحة/);
  assert.match(hot, /واتساب يدوي/);
  const tasks = read("src/components/outreach/channel-tasks.tsx");
  for (const a of ["completeChannelTaskAction", "snoozeChannelTaskAction", "cancelChannelTaskAction"])
    assert.match(tasks, new RegExp(a));
  assert.match(tasks, /النص الجاهز/);
  // UX pass 2026-12-29: overdue/today/upcoming stat boxes removed (the
  // list itself is ordered overdue-first and each row states its due
  // state); no count pills on the filter chips either.
  const panel = read("src/components/outreach/channel-tasks-panel.tsx");
  assert.doesNotMatch(panel, /مستحقة اليوم/);
  assert.match(tasks, /متأخرة — كان موعدها/);
});

test("inbox: intent filter + correction, saved-reply CRUD, next task", () => {
  const page = read("src/app/(app)/inbox/page.tsx");
  assert.match(page, /REPLY_INTENT_LABEL/);
  assert.match(page, /SavedRepliesManager/);
  assert.match(page, /IntentCorrect/);
  assert.doesNotMatch(page, /<OutreachTabs/);
  const mgr = read("src/components/outreach/saved-replies-manager.tsx");
  for (const a of ["createSavedReplyAction", "updateSavedReplyAction", "deleteSavedReplyAction"])
    assert.match(mgr, new RegExp(a));
  const next = read("src/app/(app)/inbox/action-panel.tsx");
  assert.match(next, /setReplyIntentAction/);
  assert.match(next, /linkReplyToNextTaskAction/);
  const saved = read("src/app/(app)/inbox/saved-replies.tsx");
  assert.match(saved, /الأنسب لهذا الرد/);
  assert.match(saved, /إدراج في رد/);
});

test("opportunities: explained forecast, card value/next/due, booking panel", () => {
  const board = read("src/app/(app)/opportunities/board/page.tsx");
  assert.match(board, /getPipelineForecast/);
  assert.match(board, /من وين جاء الرقم/);
  assert.match(board, /BookingPanel/);
  const client = read("src/app/(app)/opportunities/board/board-client.tsx");
  assert.match(client, /بدون قيمة تقديرية/);
  assert.match(client, /متابعة متأخرة/);
  assert.match(client, /moveOpportunityStageAction/);
  const booking = read("src/components/outreach/booking-panel.tsx");
  assert.match(booking, /updateBookingSettingsAction/);
  assert.match(booking, /cancelBookingAction/);
  assert.match(booking, /نسخ الرابط/);
});

test("company: interest factors, unified timeline kinds, log call", () => {
  const summary = read("src/components/outreach/company-summary.tsx");
  assert.match(summary, /interest\.factors/);
  assert.match(summary, /logCallAction/);
  assert.match(summary, /واتساب يدوي/);
  const timeline = read("src/components/outreach/company-timeline.tsx");
  for (const k of ["call", "whatsapp", "booking", "reply"]) assert.match(timeline, new RegExp(`"${k}"`));
  const page = read("src/app/(app)/targeting/[id]/page.tsx");
  assert.match(page, /CompanyTimeline/);
  assert.match(page, /getCompanySummary/);
});

test("campaign journey: builder, validation gate, simulation, A/B off by default", () => {
  const editor = read("src/app/(app)/campaigns/[id]/journey-editor.tsx");
  assert.match(editor, /validateJourney/);
  assert.match(editor, /simulateJourney/);
  assert.match(editor, /saveJourneyAction/);
  assert.match(editor, /disabled=\{pending \|\| !validation\.ok\}/);
  assert.match(editor, /مطفأ افتراضياً/);
  assert.match(editor, /شرط الخروج/);
  assert.match(editor, /قوالب قطاعية/);
  const ab = read("src/components/outreach/ab-results.tsx");
  assert.match(ab, /applyAbWinnerAction/);
  assert.match(ab, /فائز مقترح/);
  assert.match(ab, /suggestedWinner/);
});

test("safety: no auto-send added on manual channels in new components", () => {
  for (const p of [
    "src/components/outreach/hot-board.tsx",
    "src/components/outreach/channel-tasks.tsx",
    "src/components/outreach/company-summary.tsx",
  ]) {
    assert.ok(existsSync(join(root, p)), p);
    const src = read(p);
    assert.doesNotMatch(src, /sendWhatsAppMessageAction|auto_send/);
  }
});
