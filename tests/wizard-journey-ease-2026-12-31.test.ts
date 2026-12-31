import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  WIZARD_DEFAULTS, MESSAGE_TEMPLATES, DEFAULT_JOURNEY_STEPS, MAX_WIZARD_FOLLOWUPS,
  validateWizardStep, wizardJourney, wizardJourneySummary, wizardExtraInstructions,
} from "../src/lib/saas-readiness";
import { parseDelimited, guessMapping, previewImport, importSummaryAr } from "../src/lib/lead-import";
import { buildGenerationPrompt, sampleLeadPreview, MISSING_EVIDENCE_NOTE, FORMULA_STEPS } from "../src/lib/message-generation";
import { checkDomainDns } from "../src/lib/services/deliverability-center";
import { evaluateProofreading } from "../src/lib/proofreading";

const full = {
  ...WIZARD_DEFAULTS, name: "حملة", product: "خدمتنا", targetDescription: "شركات متعددة الفروع",
  targetingCriteria: "عندهم فروع", firstSubject: "فكرة قصيرة",
  firstBody: "السلام عليكم، عندنا خدمة تساعدكم. هل يناسبكم مكالمة قصيرة؟", confirmed: true,
};

describe("wizard journey choice: single vs sequence", () => {
  it("defaults to recommended sequence 18h / 3d / 12d and maps to engine journey", () => {
    assert.equal(WIZARD_DEFAULTS.journeyType, "sequence");
    assert.deepEqual(DEFAULT_JOURNEY_STEPS.map((s) => [s.trigger, s.delayValue, s.delayUnit]),
      [["clicked", 18, "hours"], ["no_open", 3, "days"], ["no_reply", 12, "days"]]);
    const j: any = wizardJourney(full);
    assert.equal(j.enabled, true);
    assert.equal(j.steps[0].delayMinutes, 1080);
    assert.equal(j.steps[1].trigger.afterDays, 3);
    assert.equal(j.steps[2].trigger.afterDays, 12);
    assert.ok(wizardJourneySummary(full).includes("سلسلة متابعة"));
    assert.deepEqual(validateWizardStep("message", full), []);
  });

  it("single message: no follow-ups, journey disabled, summary confirms", () => {
    const single = { ...full, journeyType: "single" as const };
    assert.deepEqual(wizardJourney(single), { enabled: false, steps: [] });
    assert.ok(wizardJourneySummary(single).includes("ما فيه أي متابعة بعدها"));
    assert.deepEqual(validateWizardStep("message", single), []);
    assert.ok(wizardExtraInstructions(single).includes("رسالة وحدة"));
  });

  it("sequence validation: enabled step required, max guard, delay and proofreading", () => {
    const none = { ...full, journeySteps: full.journeySteps.map((s) => ({ ...s, enabled: false })) };
    assert.ok(validateWizardStep("message", none).some((e) => e.includes("فعّل خطوة")));
    const many = { ...full, journeySteps: Array.from({ length: MAX_WIZARD_FOLLOWUPS + 1 }, (_, i) => ({ ...DEFAULT_JOURNEY_STEPS[0], id: `s${i}` })) };
    assert.ok(validateWizardStep("message", many).some((e) => e.includes("أقصى خطوات")));
    const badDelay = { ...full, journeySteps: [{ ...DEFAULT_JOURNEY_STEPS[0], delayValue: 0 }] };
    assert.ok(validateWizardStep("message", badDelay).some((e) => e.includes("المدة")));
    const tanween = { ...full, journeySteps: [{ ...DEFAULT_JOURNEY_STEPS[0], body: "عندنا أكثر من 250 مشروعاً" }] };
    assert.ok(validateWizardStep("message", tanween).some((e) => e.includes("تنوين")));
  });

  it("templates set journey accordingly; UI shows choice, timeline, stop conditions", () => {
    assert.equal(MESSAGE_TEMPLATES.find((t) => t.key === "question_first")?.journeyType, "single");
    assert.equal(MESSAGE_TEMPLATES.find((t) => t.key === "short_direct")?.journeyType, "sequence");
    const ui = readFileSync("src/app/(app)/campaigns/new/campaign-wizard.tsx", "utf8");
    for (const needle of ["رسالة وحدة", "سلسلة متابعة (ننصح فيها)", "خط الرحلة",
      "ما فيه أي متابعة بعدها", "توقف السلسلة لحالها", "أضف خطوة متابعة",
      "مشكلته أولاً، بعدين الحل، بعدين سؤال سهل", "اكتب لي الرسالة بالذكاء", "WhatIsThis"])
      assert.ok(ui.includes(needle), needle);
    const action = readFileSync("src/lib/actions/campaigns.ts", "utf8");
    assert.ok(action.includes('formData.get("journey")'), "journey persisted on save");
  });
});

describe("message generation pipeline", () => {
  it("prompt assembles offer, evidence with source/date, formula and guide", () => {
    const { system, prompt, evidenceUsed } = buildGenerationPrompt({
      offer: "منصة تشغيل", audience: "مقاولون متعددو الفروع", goal: "اجتماع",
      tone: "friendly", companyName: "شركتنا", writingGuide: "لا تذكر السعر",
      lead: { name: "شركة مثال", activity: "مقاولات", branches: "3 فروع",
        observation: "مشاريع جديدة معلنة", source: "موقع الشركة", observedAt: "31/12/2026" },
    });
    assert.equal(evidenceUsed, true);
    for (const needle of ["مشاريع جديدة معلنة", "موقع الشركة", "31/12/2026", "ألم واحد", "سؤال واحد سهل", "لا تذكر السعر", "بدون تنوين"])
      assert.ok((system + prompt).includes(needle), needle);
  });

  it("missing evidence is stated, never invented; sample passes proofreading", () => {
    const { prompt, evidenceUsed } = buildGenerationPrompt({
      offer: "خدمة", audience: "شركات", goal: "", tone: "direct", companyName: "شركتنا",
    });
    assert.equal(evidenceUsed, false);
    assert.ok(prompt.includes(MISSING_EVIDENCE_NOTE));
    assert.ok(prompt.includes("لا تخترع"));
    const sample = sampleLeadPreview({ product: "خدمتنا", audience: "مقاولون" });
    assert.ok(evaluateProofreading({ subject: sample.subject, body: sample.body }).ok);
    assert.equal(FORMULA_STEPS.length, 3);
  });

  it("AI disabled state is honest in service and UI, never fake generation", () => {
    const svc = readFileSync("src/lib/services/ai-access.ts", "utf8");
    assert.ok(svc.includes("ما فيه مزود ذكاء مربوط للحين"));
    assert.ok(svc.includes("buildGenerationPrompt"));
    const ui = readFileSync("src/app/(app)/campaigns/new/campaign-wizard.tsx", "utf8");
    assert.ok(ui.includes("disabled={!aiEnabled || aiBusy}"));
  });
});

describe("lead import ease", () => {
  const csv = "الاسم,البريد,الجوال\nشركة أ,info@a.sa,0501\nشركة ب,bad-email,0502\nشركة أ مكررة,info@a.sa,0503\nشركة ج,info@c.sa,0504\nشركة د,info@d.sa,0505";
  it("parses CSV/TSV, guesses Arabic mapping, counts dedupe/suppression/existing", () => {
    const { headers, rows } = parseDelimited(csv);
    const map = guessMapping(headers);
    assert.deepEqual([map.name, map.email, map.phone], [0, 1, 2]);
    const p = previewImport(rows, map, {
      existingEmails: new Set(["info@c.sa"]), suppressedEmails: new Set(["info@d.sa"]),
    });
    assert.equal(p.valid.length, 1);
    assert.equal(p.duplicatesInFile, 1);
    assert.equal(p.alreadyInPlatform, 1);
    assert.equal(p.suppressed, 1);
    assert.ok(p.errors.some((e) => e.includes("شكله غلط")));
    assert.ok(importSummaryAr(p).includes("قائمة المنع"));
    const tsv = parseDelimited("name\temail\nAcme\tinfo@acme.sa");
    assert.equal(previewImport(tsv.rows, guessMapping(tsv.headers)).valid.length, 1);
  });

  it("import UI previews before importing and explains xlsx honestly", () => {
    const ui = readFileSync("src/app/(app)/targeting/lead-import.tsx", "utf8");
    for (const needle of ["عاين وافحص قبل الاستيراد", "استورد الجاهز بس", "احفظه CSV"])
      assert.ok(ui.includes(needle), needle);
  });
});

describe("guided sending-domain setup", () => {
  it("per-record pass/fail states with plain next step", async () => {
    const ok = await checkDomainDns("example.sa", {
      resolveTxt: async (host) => host.startsWith("_dmarc")
        ? [["v=DMARC1; p=reject;"]]
        : host.includes("_domainkey") ? [["v=DKIM1; k=rsa; p=abc"]]
        : [["v=spf1 include:amazonses.com ~all"]],
    });
    assert.equal(ok.ok && ok.overall, "ok");
    const missing = await checkDomainDns("example.sa", { resolveTxt: async () => [] });
    assert.equal(missing.ok && missing.overall, "fail");
    if (missing.ok) for (const c of missing.checks) assert.ok(c.fixAr.length > 10, c.kind);
  });

  it("guide has numbered steps, copy fields and verify button", () => {
    const guide = readFileSync("src/app/(app)/settings/resend-dns.tsx", "utf8");
    assert.ok(guide.includes("الخطوة 1") && guide.includes("DomainVerify"));
    const verify = readFileSync("src/app/(app)/settings/domain-verify.tsx", "utf8");
    for (const needle of ["تحقق الحين", "وش تسوي", "نطاقك جاهز للإرسال"])
      assert.ok(verify.includes(needle), needle);
  });
});
