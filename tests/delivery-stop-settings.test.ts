import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseSchedulingConfig,
  schedulingConfigToLimits,
} from "../src/lib/services/scheduling";
import {
  evaluateBounceGuard,
  evaluateDomainBounceBlock,
} from "../src/lib/services/email-gate";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("delivery stop defaults preserve the rule that was live", () => {
  const cfg = parseSchedulingConfig({});
  assert.equal(cfg.stopAutomatedOnHighBounce, true);
  assert.equal(cfg.bounceRateWindowDays, 7);
  assert.equal(cfg.bounceRateMaxPct, 5);
  assert.equal(cfg.bounceRateMinSent, 50);
  assert.equal(cfg.bounceStopScope, "all");
  assert.equal(cfg.stopAutomatedOnHighComplaints, false);
  assert.equal(cfg.complaintRateMaxPct, 0.3);
  assert.equal(cfg.blockRepeatedBounceDomain, true);
  assert.equal(cfg.domainBounceWindowDays, 90);
  assert.equal(cfg.domainBounceMinCount, 3);
  assert.equal(cfg.domainBounceMinSharePct, 50);
});

test("legacy thresholds migrate once and stale legacy keys are removed on save", () => {
  const cfg = parseSchedulingConfig({
    healthAutoStop: true,
    bounceStopPct: 4,
    complaintStopPct: 0.2,
    healthMinSample: 20,
  });
  assert.equal(cfg.stopAutomatedOnHighBounce, true);
  assert.equal(cfg.bounceRateMaxPct, 4);
  assert.equal(cfg.bounceRateMinSent, 50);
  assert.equal(cfg.stopAutomatedOnHighComplaints, true);
  assert.equal(cfg.complaintRateMaxPct, 0.2);

  const saved = schedulingConfigToLimits(cfg, {
    healthAutoStop: true,
    bounceStopPct: 4,
    complaintStopPct: 0.2,
    healthMinSample: 20,
    unrelated: "kept",
  });
  assert.equal(saved.unrelated, "kept");
  assert.equal("healthAutoStop" in saved, false);
  assert.equal("bounceStopPct" in saved, false);
  assert.equal("complaintStopPct" in saved, false);
  assert.equal("healthMinSample" in saved, false);
});

test("owner settings change the bounce and complaint decision", () => {
  const custom = parseSchedulingConfig({
    stopAutomatedOnHighBounce: true,
    bounceRateWindowDays: 14,
    bounceRateMaxPct: 10,
    bounceRateMinSent: 20,
    bounceStopScope: "new_addresses_only",
    stopAutomatedOnHighComplaints: true,
    complaintRateMaxPct: 1,
  });
  const underCustomLimit = evaluateBounceGuard({ sent: 100, bounced: 8, complained: 0, settings: custom });
  assert.equal(underCustomLimit.blocked, false);
  assert.equal(underCustomLimit.windowDays, 14);
  assert.equal(underCustomLimit.scope, "new_addresses_only");
  assert.match(underCustomLimit.settingsAr, /الرسائل التلقائية الأولى لعناوين جديدة فقط/);

  const complaintStop = evaluateBounceGuard({ sent: 100, bounced: 0, complained: 1, settings: custom });
  assert.equal(complaintStop.blocked, true);
  assert.equal(complaintStop.complaintBlocked, true);
  assert.match(complaintStop.reasonAr ?? "", /نسبة الشكاوى/);

  const disabled = evaluateBounceGuard({
    sent: 100,
    bounced: 50,
    settings: { ...custom, stopAutomatedOnHighBounce: false, stopAutomatedOnHighComplaints: false },
  });
  assert.equal(disabled.blocked, false);
  assert.match(disabled.settingsAr, /مقفل من الإعدادات/);
});

test("repeated-domain rule follows owner settings and can be turned off", () => {
  assert.equal(evaluateDomainBounceBlock({ dispatched: 4, bounced: 3 }), true);
  assert.equal(
    evaluateDomainBounceBlock({
      dispatched: 4,
      bounced: 3,
      settings: { domainBounceMinCount: 4 },
    }),
    false,
  );
  assert.equal(
    evaluateDomainBounceBlock({
      dispatched: 4,
      bounced: 3,
      settings: { blockRepeatedBounceDomain: false },
    }),
    false,
  );
});

test("settings UI has one plain-language place and no old duplicate fields", () => {
  const panel = read("src/app/(app)/settings/delivery-stop-panel.tsx");
  assert.match(panel, /إيقاف الإرسال التلقائي إذا ارتفعت الرسائل المرتدة أو الشكاوى/);
  for (const field of [
    "stopAutomatedOnHighBounce",
    "bounceStopScope",
    "bounceRateMaxPct",
    "bounceRateWindowDays",
    "bounceRateMinSent",
    "stopAutomatedOnHighComplaints",
    "complaintRateMaxPct",
    "blockRepeatedBounceDomain",
    "domainBounceMinCount",
    "domainBounceMinSharePct",
    "domainBounceWindowDays",
  ]) {
    assert.match(panel, new RegExp(field), field);
  }
  assert.doesNotMatch(panel, /حارس الارتداد|الإيقاف الصحي/);

  const schedulingForm = read("src/app/(app)/settings/scheduling-form.tsx");
  assert.doesNotMatch(schedulingForm, /name="healthAutoStop"|name="bounceStopPct"|name="complaintStopPct"|name="healthMinSample"/);
  assert.match(schedulingForm, /سلامة الإرسال/);

  const action = read("src/lib/actions/settings.ts");
  assert.match(action, /saveDeliveryStopSettingsAction/);
  assert.match(action, /\.\.\.prev/);

  const emails = read("src/lib/services/emails.ts");
  assert.match(emails, /new_addresses_only/);
  assert.match(emails, /previouslyDelivered/);
  assert.doesNotMatch(emails, /eff\.healthAutoStop/);
});
