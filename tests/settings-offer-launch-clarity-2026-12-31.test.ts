import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  WIZARD_STEPS, WIZARD_DEFAULTS, settingsCompleteness, firstRunChecklist,
  resolveWizardOffer, wizardReviewSentence, wizardExtraInstructions,
} from "../src/lib/saas-readiness";

describe("optional offerings catalog (owner 2026-12-31)", () => {
  it("empty catalog never makes business section incomplete", () => {
    const c = settingsCompleteness({
      companyProfileDone: true, offeringsCount: 0, emailConnected: true,
      senderDone: true, guideDone: true, templatesCount: 0,
      campaignCount: 0, mcpConnected: false, storageReady: false,
    });
    assert.equal(c.business.state, "complete");
  });
  it("first-run offer step carries no penalty when catalog empty", () => {
    const steps = firstRunChecklist({
      companyProfileDone: true, offerDone: false, emailConnected: true,
      campaignCount: 1, reviewedMessageCount: 1,
    });
    assert.equal(steps.find((s) => s.key === "offer")?.done, true);
    assert.ok(steps.find((s) => s.key === "offer")?.hint.includes("اختياري"));
  });
  it("settings UI: catalog collapsed + optional explanation, ordered instructions", () => {
    const form = readFileSync("src/app/(app)/settings/settings-form.tsx", "utf8");
    assert.ok(form.includes("<details"), "catalog collapsed by default");
    assert.ok(form.includes("إذا عندك أكثر من خدمة، الذكاء يختار المناسبة لكل عميل محتمل"));
    assert.ok(form.includes("حددها في الحملة نفسها وما تحتاج تعبي هنا"));
    const order = ["1. تعليمات عامة", "2. كيف نختار العميل المحتمل", "3. وش الممنوع", "4. نبرة الكلام"];
    const idx = order.map((x) => form.indexOf(x));
    assert.ok(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1])), "ordered fields");
  });
});

describe("campaign offer override + launch clarity", () => {
  const catalog = [{ name: "نظام إدارة الشحنات", description: "لللوجستيات" }];
  it("free-text campaign offer overrides catalog", () => {
    assert.deepEqual(resolveWizardOffer({ product: "موقع ولوحة تحكم" }, catalog),
      { offer: "موقع ولوحة تحكم", fromCatalog: false, description: undefined });
    assert.equal(resolveWizardOffer({ product: "نظام إدارة الشحنات" }, catalog).fromCatalog, true);
    assert.equal(resolveWizardOffer({ product: "خدمة وحدة" }, []).offer, "خدمة وحدة");
  });
  it("briefing states campaign offer beats catalog", () => {
    const d = { ...WIZARD_DEFAULTS, product: "موقع ولوحة تحكم" };
    assert.ok(wizardExtraInstructions(d).includes("يغلب كتالوج الخدمات"));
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
