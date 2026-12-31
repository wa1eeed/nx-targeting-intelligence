import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  WIZARD_STEPS, WIZARD_DEFAULTS, settingsCompleteness, firstRunChecklist,
  resolveWizardOffer, wizardReviewSentence, wizardExtraInstructions,
} from "../src/lib/saas-readiness";

describe("offerings catalog deleted (owner 2026-12-31)", () => {
  it("no catalog: business completeness depends on company profile only", () => {
    const c = settingsCompleteness({
      companyProfileDone: true, emailConnected: true,
      senderDone: true, guideDone: true, templatesCount: 0,
      campaignCount: 0, mcpConnected: false, storageReady: false,
    });
    assert.equal(c.business.state, "complete");
  });
  it("first-run checklist has no catalog/offer step", () => {
    const steps = firstRunChecklist({
      companyProfileDone: true, emailConnected: true,
      campaignCount: 1, reviewedMessageCount: 1,
    });
    assert.ok(!steps.some((s) => s.key === "offer"));
  });
  it("settings UI: no catalog at all, ordered instructions", () => {
    const form = readFileSync("src/app/(app)/settings/settings-form.tsx", "utf8");
    assert.ok(!form.includes("خدماتنا ومنتجاتنا"), "catalog deleted from settings UI");
    assert.ok(!form.includes("OfferingsEditor"));
    const mcp = readFileSync("src/lib/mcp/tools.ts", "utf8");
    assert.ok(!mcp.includes("settings.offerings"), "MCP context has no catalog dependence");
    const order = ["1. تعليمات عامة", "2. كيف نختار العميل المحتمل", "3. وش الممنوع", "4. نبرة الكلام"];
    const idx = order.map((x) => form.indexOf(x));
    assert.ok(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1])), "ordered fields");
  });
});

describe("campaign-defined offer + launch clarity", () => {
  it("offer comes from the campaign wizard itself", () => {
    assert.deepEqual(resolveWizardOffer({ product: "موقع ولوحة تحكم" }), { offer: "موقع ولوحة تحكم" });
  });
  it("briefing carries the campaign offer as source", () => {
    const d = { ...WIZARD_DEFAULTS, product: "موقع ولوحة تحكم" };
    assert.ok(wizardExtraInstructions(d).includes("وش تبيع هذي الحملة: موقع ولوحة تحكم"));
  });
  it("every wizard step has an outcome; review sentence is plain", () => {
    assert.equal(WIZARD_STEPS.length, 5);
    assert.ok(WIZARD_STEPS.every((s) => s.outcome.length > 10));
    const d = { ...WIZARD_DEFAULTS, product: "موقع ولوحة تحكم", targetDescription: "مقاولون متعددو الفروع" };
    const s = wizardReviewSentence(d);
    assert.ok(s.includes("مقاولون متعددو الفروع") && s.includes("موقع ولوحة تحكم") && s.includes("رسالة باليوم"));
  });
  it("launch clarity UI: primary button, step header, dry-run", () => {
    const page = readFileSync("src/app/(app)/campaigns/page.tsx", "utf8");
    assert.ok(page.includes("أطلق حملة جديدة"));
    const wiz = readFileSync("src/app/(app)/campaigns/new/campaign-wizard.tsx", "utf8");
    assert.ok(wiz.includes("الخطوة {step + 1} من 5"));
    assert.ok(wiz.includes("وش تبيع في هذي الحملة؟"));
    assert.ok(wiz.includes("جرّب بلا إرسال (مسودة)"));
    assert.ok(wiz.includes("wizardReviewSentence"));
  });
});

import { generationAtFor, isGenerationDue, generationCountdownLabel, splitCountdown, GENERATION_LEAD_HOURS } from "../src/lib/countdown";
import { templateDueAt } from "../src/lib/services/template-generation";

describe("template generation countdown + scheduling", () => {
  const due = new Date("2027-01-02T15:39:40.000Z");
  it("generation moment is due minus 12h, real target", () => {
    assert.equal(GENERATION_LEAD_HOURS, 12);
    assert.equal(generationAtFor(due).toISOString(), "2027-01-02T03:39:40.000Z");
    assert.equal(isGenerationDue(due, new Date("2027-01-02T03:39:39Z")), false);
    assert.equal(isGenerationDue(due, new Date("2027-01-02T03:39:40Z")), true);
  });
  it("due derivation: hold, journey action, else now", () => {
    const now = new Date("2026-12-31T00:00:00Z");
    assert.equal(templateDueAt({ holdUntil: due }, now).getTime(), due.getTime());
    assert.equal(templateDueAt({ journeyActionDueAt: due }, now).getTime(), due.getTime());
    assert.equal(templateDueAt({}, now).getTime(), now.getTime());
  });
  it("label says سيتم توليد المحتوى خلال with segments", () => {
    const parts = splitCountdown(generationAtFor(due), new Date("2026-12-31T03:39:40Z"));
    assert.ok(generationCountdownLabel(parts).startsWith("سيتم توليد المحتوى خلال"));
    assert.ok(generationCountdownLabel(splitCountdown(due, due)).includes("حان موعد توليد المحتوى"));
  });
  it("dispatcher generates or creates executor task; card shows both timestamps", () => {
    const svc = readFileSync("src/lib/services/template-generation.ts", "utf8");
    assert.ok(svc.includes("generateWizardMessage") && svc.includes("evaluateProofreading"));
    assert.ok(svc.includes("template-generation:") && svc.includes("createTask"));
    const journey = readFileSync("src/lib/services/journey.ts", "utf8");
    assert.ok(journey.includes("runDueTemplateGeneration"));
    const page = readFileSync("src/app/(app)/messages/page.tsx", "utf8");
    assert.ok(page.includes('label="سيتم توليد المحتوى خلال"'));
    assert.ok(page.includes("موعد التوليد") && page.includes("موعد الخطوة"));
    assert.ok(page.includes("earliestGeneration"));
  });
});
