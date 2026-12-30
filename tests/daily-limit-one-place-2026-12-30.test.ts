import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { effectiveCaps } from "../src/lib/services/scheduling";

// Owner 2026-12-30: he wanted outreach at 80/day (reserving 20 of the shared
// Resend allowance for platform signals) and found the daily limit in two
// places. One place only now: Settings → وقت الإرسال وحدوده.

const settingsForm = readFileSync("src/app/(app)/settings/settings-form.tsx", "utf8");
const schedulingForm = readFileSync("src/app/(app)/settings/scheduling-form.tsx", "utf8");
const settingsAction = readFileSync("src/lib/actions/settings.ts", "utf8");
const campaignFields = readFileSync("src/app/(app)/campaigns/campaign-scheduling-fields.tsx", "utf8");

test("limits tab has no duplicate daily-limit input, only a pointer", () => {
  assert.ok(!settingsForm.includes("limit_maxEmailsPerDay"), "duplicate input must be gone");
  assert.ok(!settingsForm.includes('label="الحد اليومي للرسائل"'));
  assert.match(settingsForm, /حد الإرسال اليومي ما ينضبط من هنا/);
  assert.match(settingsForm, /#scheduling/);
  assert.match(settingsForm, /وقت الإرسال وحدوده/);
});

test("saving the limits tab can never reset the daily cap", () => {
  // The old code parsed an absent field to 20 and overwrote both keys.
  assert.ok(!settingsAction.includes("limit_maxEmailsPerDay"));
  assert.ok(!/maxEmailsPerDay:\s*daily/.test(settingsAction));
  assert.ok(!/globalDailyLimit:\s*daily/.test(settingsAction));
  assert.match(settingsAction, /never write the daily-limit keys here/);
});

test("scheduling labels say plainly which limit is which", () => {
  assert.match(schedulingForm, /أقصى رسائل استهداف باليوم من كل الحملات/);
  assert.match(schedulingForm, /المجموع اليومي لكل الحملات مع بعض، مو لكل حملة/);
  assert.match(schedulingForm, /تحجز الباقي لإشارات وتنبيهات المنصة/);
  assert.match(schedulingForm, /الحد اليومي الافتراضي لأي حملة/);
  assert.match(schedulingForm, /الأصغر بين حد الحملة ومجموع كل الحملات/);
  assert.ok(!schedulingForm.includes('label="الحد اليومي العام"'));
});

test("campaign field explains smaller-of-two and shows the effective cap", () => {
  assert.match(campaignFields, /الحد اليومي لهالحملة بس/);
  assert.match(campaignFields, /الأصغر بينه وبين/);
  assert.match(campaignFields, /Math\.min\(eff\.campaignDailyLimit, scheduling\.globalDailyLimit\)/);
});

test("effective daily cap is the smaller of campaign vs all-campaigns total", () => {
  // Owner scenario: total 80 to reserve 20 for platform signals,
  // contractors campaign still at 100 → effective 80, governed by total.
  const a = effectiveCaps(
    { globalDailyLimit: 80, hourlyLimit: 20 },
    { campaignDailyLimit: 100, campaignHourlyLimit: 20 },
  );
  assert.equal(a.dailyCap, 80);
  assert.equal(a.dailyGovernedBy, "global");
  const b = effectiveCaps(
    { globalDailyLimit: 300, hourlyLimit: 20 },
    { campaignDailyLimit: 100, campaignHourlyLimit: 20 },
  );
  assert.equal(b.dailyCap, 100);
  assert.equal(b.dailyGovernedBy, "campaign");
});
