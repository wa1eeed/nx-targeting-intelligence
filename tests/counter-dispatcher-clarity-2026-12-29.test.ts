import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseSchedulingConfig,
  resolveEffectiveScheduling,
  effectiveCaps,
  dispatcherStateAr,
  GOVERNING_LAYER_AR,
} from "../src/lib/services/scheduling";
import { collectActivityImages } from "../src/lib/activity-images";
import { COUNTER_DEFINITIONS } from "../src/lib/counter-definitions";

// Live audit 2026-12-29: global layer 300/day 09:00–17:00 Sun–Thu beside the
// owner's campaign limits 100/day, 20/hr, 07:00–15:00, all days, spacing 3.
const global = parseSchedulingConfig({
  globalDailyLimit: 300, hourlyLimit: 20, windowStart: "09:00", windowEnd: "17:00",
  sendDays: [0, 1, 2, 3, 4], campaignDailyLimit: 20, campaignHourlyLimit: 5, spacingMinutes: 3,
});
const ownerCampaign = resolveEffectiveScheduling(global, {
  campaignDailyLimit: 100, campaignHourlyLimit: 20,
  windowStart: "07:00", windowEnd: "15:00", sendDays: [0, 1, 2, 3, 4, 5, 6], spacingMinutes: 3,
});

test("narrower layer wins: wider global ceiling cannot widen owner campaign limits", () => {
  const caps = effectiveCaps(global, ownerCampaign);
  assert.equal(caps.dailyCap, 100);
  assert.equal(caps.dailyGovernedBy, "campaign");
  assert.equal(caps.hourlyCap, 20);
  // Window/days/spacing are the campaign's effective values, not global's.
  assert.equal(ownerCampaign.windowStart, "07:00");
  assert.equal(ownerCampaign.windowEnd, "15:00");
  assert.equal(ownerCampaign.sendDays.length, 7);
  assert.equal(ownerCampaign.spacingMinutes, 3);
  assert.match(GOVERNING_LAYER_AR, /الأضيق يفوز/);
});

test("global cap binds when it is the narrower layer; 0 hourly = no cap", () => {
  const caps = effectiveCaps(
    { globalDailyLimit: 50, hourlyLimit: 0 },
    { campaignDailyLimit: 100, campaignHourlyLimit: 20 },
  );
  assert.equal(caps.dailyCap, 50);
  assert.equal(caps.dailyGovernedBy, "global");
  assert.equal(caps.hourlyCap, 20);
  assert.equal(caps.hourlyGovernedBy, "campaign");
  const none = effectiveCaps(
    { globalDailyLimit: 50, hourlyLimit: 0 },
    { campaignDailyLimit: 50, campaignHourlyLimit: 0 },
  );
  assert.equal(none.hourlyCap, 0);
  assert.equal(none.hourlyGovernedBy, "none");
  assert.equal(none.dailyGovernedBy, "equal");
});

test("dispatcher state names the delivery stop, never plain «شغال»", () => {
  const blocked = dispatcherStateAr({
    masterAutoSend: true, windowStart: "09:00", windowEnd: "17:00", globalDailyLimit: 300,
    bounceGuard: {
      blocked: true,
      reasonAr: "أوقفنا كل الرسائل التلقائية مؤقتاً لأن نسبة الرسائل المرتدة آخر 7 أيام 8% (13 من 162)، وهي أعلى من الحد اللي اخترته 5%.",
      nextStepAr: "نظّف العناوين المرتدة.",
    },
  });
  assert.match(blocked, /أوقفنا كل الرسائل التلقائية/);
  assert.match(blocked, /8%/);
  assert.match(blocked, /الخطوة التالية/);
  const clear = dispatcherStateAr({
    masterAutoSend: true, windowStart: "09:00", windowEnd: "17:00", globalDailyLimit: 300,
    bounceGuard: { blocked: false, reasonAr: null, nextStepAr: null },
  });
  assert.doesNotMatch(clear, /أوقفنا كل الرسائل التلقائية/);
  assert.match(clear, /الأضيق يفوز/);
  const off = dispatcherStateAr({
    masterAutoSend: false, windowStart: "09:00", windowEnd: "17:00", globalDailyLimit: 300,
    bounceGuard: { blocked: true, reasonAr: "x", nextStepAr: "y" },
  });
  assert.match(off, /المفتاح الرئيسي/);
});

test("activity images: sent uses split from drafts; usage is not approval", () => {
  const img = (url: string) => [{ type: "image", url, caption: "إنشاءات" }];
  const rows = [
    { media: img("https://x/a.jpg"), status: "Delivered", sentAt: new Date() },
    { media: img("https://x/a.jpg"), status: "Bounced", sentAt: new Date() },
    { media: img("https://x/a.jpg"), status: "Draft", sentAt: null },
    { media: img("https://x/b.jpg"), status: "Approved", sentAt: null },
    { media: "nope", status: "Sent", sentAt: new Date() },
  ];
  const out = collectActivityImages(rows as any);
  assert.equal(out.length, 2);
  assert.deepEqual(
    { uses: out[0].uses, sentUses: out[0].sentUses, draftUses: out[0].draftUses },
    { uses: 3, sentUses: 2, draftUses: 1 },
  );
  assert.equal(out[1].sentUses, 0);
});

test("counter definitions keep competing numbers apart", () => {
  assert.match(COUNTER_DEFINITIONS.repliesReceived, /بدون ردود سجلات بيانات الاختبار/);
  assert.match(COUNTER_DEFINITIONS.repliesInboxList, /شاملة الردود الآلية وردود بيانات الاختبار/);
  assert.match(COUNTER_DEFINITIONS.sentTotal, /شاملة المرتدة والمشتكى منها/); // one definition since 2027-01-01
  assert.match(COUNTER_DEFINITIONS.deliverabilitySent, /شاملة المرتدة/);
  assert.match(COUNTER_DEFINITIONS.deliverabilitySent, /نفس تعريف sentTotal/);
  assert.match(COUNTER_DEFINITIONS.dispatchedTotal, /خرجت للمزود فعلاً/);
});

test("surfaces carry the definitions and governing layer (source assertions)", () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  const settings = read("src/lib/services/settings.ts");
  assert.match(settings, /automatedSendingBlockedNow/);
  assert.match(settings, /governingLayerAr: GOVERNING_LAYER_AR/);
  assert.match(settings, /usedInSentMail/);
  assert.match(settings, /غير معتمدة بعد/);
  const stats = read("src/lib/services/stats.ts");
  assert.match(stats, /repliesExcludedAsTest/);
  assert.match(stats, /dispatchedTotal/);
  assert.doesNotMatch(stats, /unstampedTotal, sentTotal/);
  const panel = read("src/app/(app)/settings/dispatcher-status-panel.tsx");
  assert.match(panel, /الإرسال التلقائي واقف لارتفاع الرسائل المرتدة أو الشكاوى/);
  assert.match(panel, /effectiveDailyCap/);
  const settingsPage = read("src/app/(app)/settings/page.tsx");
  assert.match(settingsPage, /DispatcherStatusPanel/);
  assert.match(settingsPage, /الاستعمال مو اعتماد/);
  assert.match(settingsPage, /انرسلت \{img\.sentUses\}/);
  const inbox = read("src/app/(app)/inbox/page.tsx");
  assert.match(inbox, /تشمل ردود بيانات الاختبار/);
});
