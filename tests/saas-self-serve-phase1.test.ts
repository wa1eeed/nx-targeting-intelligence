import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  WIZARD_DEFAULTS, validateWizardStep, wizardProgress, wizardExtraInstructions,
  firstRunChecklist, setupComplete, settingsCompleteness,
} from "../src/lib/saas-readiness";
import {
  parseAiProviders, generateApiKey, verifyApiKey, publicApiKeys, MCP_PERMISSION_GROUPS,
} from "../src/lib/ai-providers";

const full = {
  ...WIZARD_DEFAULTS,
  name: "حملة تجريبية", product: "خدمتنا", targetDescription: "شركات عندها أكثر من فرع",
  targetingCriteria: "عندهم فروع وموقع ضعيف",
  firstSubject: "فكرة قصيرة", firstBody: "السلام عليكم، عندنا خدمة تساعدكم. هل يناسبكم مكالمة قصيرة؟",
  confirmed: true,
};

describe("campaign launch wizard (SaaS phase 1)", () => {
  it("validates each step in human Arabic", () => {
    assert.ok(validateWizardStep("offer", WIZARD_DEFAULTS).length >= 3);
    assert.deepEqual(validateWizardStep("offer", full), []);
    assert.deepEqual(validateWizardStep("target", full), []);
    assert.ok(validateWizardStep("target", { ...full, source: "upload_list", uploadList: "" }).length);
    assert.deepEqual(validateWizardStep("message", full), []);
    assert.ok(validateWizardStep("limits", { ...full, hourlyLimit: 99, dailyLimit: 10 })
      .some((e) => e.includes("الساعي")));
    assert.ok(validateWizardStep("limits", { ...full, windowStart: "15:00", windowEnd: "07:00" }).length);
  });

  it("proofreading gate blocks tanween in the first message", () => {
    const errors = validateWizardStep("message", { ...full, firstBody: "عندنا أكثر من 250 مشروعاً" });
    assert.ok(errors.some((e) => e.includes("تنوين")));
  });

  it("review requires explicit confirmation; progress counts complete steps", () => {
    assert.ok(validateWizardStep("review", { ...full, confirmed: false }).length);
    assert.deepEqual(validateWizardStep("review", full), []);
    assert.deepEqual(wizardProgress(full), { done: 4, total: 4 });
    assert.ok(wizardExtraInstructions(full).includes("بوابة التدقيق اللغوي"));
  });

  it("wizard UI: autosave, preview, draft-first, no send without confirmation", () => {
    const ui = readFileSync("src/app/(app)/campaigns/new/campaign-wizard.tsx", "utf8");
    assert.ok(ui.includes("localStorage"), "draft autosave");
    assert.ok(ui.includes("معاينة مثل ما توصل العميل المحتمل"));
    assert.ok(ui.includes('value="draft"') && ui.includes("جرّب بلا إرسال (مسودة)"));
    assert.ok(ui.includes("disabled={!d.confirmed"), "launch gated on confirmation");
    assert.ok(ui.includes("MESSAGE_TEMPLATES"), "template library");
  });
});

describe("first-run checklist + settings completeness", () => {
  const empty = { companyProfileDone: false, offerDone: false, emailConnected: false, campaignCount: 0, reviewedMessageCount: 0 };
  it("five owner steps, exact links, real-state completion", () => {
    const steps = firstRunChecklist(empty);
    assert.deepEqual(steps.map((s) => s.label),
      ["أكمل ملف شركتك", "وش نبيع ولمن", "اربط بريد الإرسال", "أنشئ أول حملة", "راجع أول رسائل"]);
    assert.ok(steps.every((s) => s.href.startsWith("/")));
    assert.equal(setupComplete(empty), false);
    assert.equal(setupComplete({ companyProfileDone: true, offerDone: true, emailConnected: true, campaignCount: 1, reviewedMessageCount: 1 }), true);
  });

  it("settings sections report مكتمل/ناقص/اختياري with missing + why", () => {
    const c = settingsCompleteness({
      companyProfileDone: false, offeringsCount: 0, emailConnected: false,
      senderDone: false, guideDone: true, templatesCount: 0,
      campaignCount: 0, mcpConnected: false, storageReady: false,
    });
    assert.equal(c.business.state, "incomplete");
    assert.ok(c.business.missing && c.business.why);
    assert.equal(c.writing.state, "complete");
    assert.equal(c.connect.state, "optional");
    assert.equal(c.providers.state, "optional");
    assert.equal(c.apikeys.state, "optional");
  });
});

describe("provider-agnostic AI access", () => {
  it("providers disabled by default, masked state never exposes keys", () => {
    const states = parseAiProviders({ anthropic: { enabled: true, model: "x", keyEncrypted: "v1.secret" } });
    assert.equal(states.anthropic.hasKey, true);
    assert.equal(states.openai.enabled, false);
    assert.ok(!JSON.stringify(states).includes("v1.secret"));
    assert.equal(parseAiProviders(null).anthropic.enabled, false);
  });

  it("api keys: hash-only storage, verify, revoke, public view hides hash", () => {
    const gen = generateApiKey();
    const stored = { id: "k1", name: "نظام", prefix: gen.prefix, hash: gen.hash, permissions: ["read"] as const, createdAt: "", revokedAt: null };
    assert.ok(verifyApiKey(gen.plain, stored as any));
    assert.ok(!verifyApiKey("isk_wrong", stored as any));
    assert.ok(!verifyApiKey(gen.plain, { ...stored, revokedAt: "2026-12-31" } as any));
    assert.ok(!JSON.stringify(publicApiKeys([stored])).includes(gen.hash));
  });

  it("permission groups are plain قراءة/كتابة/إرسال", () => {
    assert.deepEqual(MCP_PERMISSION_GROUPS.map((g) => g.label), ["قراءة", "كتابة", "إرسال"]);
  });

  it("rename gate: no Claude-specific settings UI, MCP is provider-agnostic", () => {
    const page = readFileSync("src/app/(app)/settings/page.tsx", "utf8");
    assert.ok(!page.includes("ربط Claude"), "no Claude-specific connect label");
    assert.ok(page.includes("ربط الذكاء الاصطناعي (MCP)"));
    assert.ok(page.includes("مزودو الذكاء الاصطناعي"));
    assert.ok(page.includes("مفاتيح API"));
    assert.ok(page.includes("أي عميل MCP يشتغل بنفس الرابط"));
    const onboarding = readFileSync("src/components/onboarding-card.tsx", "utf8");
    assert.ok(!onboarding.includes("اربط Claude"), "checklist has no MCP requirement");
  });
});
