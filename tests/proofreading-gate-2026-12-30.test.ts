import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateProofreading, assertProofreading } from "../src/lib/proofreading";
import { defaultMessageGuide, compileGuide } from "../src/lib/services/message-guide";

const guideSrc = readFileSync("src/lib/services/message-guide.ts", "utf8");
const emailsSrc = readFileSync("src/lib/services/emails.ts", "utf8");

test("owner incident: stacked opening verbs «شفنا أعجبنا» are rejected and named", () => {
  const r = evaluateProofreading({
    subject: "شركة رواد المشاريع للمقاولات: كيف يلقاكم العميل الجديد؟",
    body: "معكم فريق NX Solutions. شفنا أعجبنا أن شركتكم تعمل منذ عام 2006 كمقاول حكومي معتمد.",
  });
  assert.equal(r.ok, false);
  assert.ok(r.issues.some((i) => i.code === "proofreading_double_verb" && i.word === "شفنا أعجبنا"));
  assert.match(r.reasons.join(" "), /اختر واحداً بس/);
});

test("owner incident: tanween «250 مشروعاً» is rejected and named", () => {
  const r = evaluateProofreading({ body: "أنجزت أكثر من 250 مشروعاً بقيمة تقديرية 3 مليارات ريال." });
  assert.equal(r.ok, false);
  assert.ok(r.issues.some((i) => i.code === "proofreading_tanween" && i.word === "مشروعاً"));
  // damma/kasra tanween too
  assert.equal(evaluateProofreading({ body: "هذا عرضٌ خاص وخصمٍ كبير" }).ok, false);
});

test("exact consecutive duplicate Arabic word is rejected", () => {
  const r = evaluateProofreading({ body: "طلباتكم تجيكم من من واتساب أكثر؟" });
  assert.equal(r.ok, false);
  assert.ok(r.issues.some((i) => i.code === "proofreading_duplicate_word" && i.word === "من"));
});

test("clean v6 sample with fixed closing, UTM URL and numbers passes", () => {
  const body = [
    "السلام عليكم ورحمة الله وبركاته فريق شركة رواد المشاريع للمقاولات،",
    "معكم فريق NX Solutions. شفنا أن شركتكم تعمل منذ عام 2006، وأنجزت أكثر من 250 مشروع بقيمة تقديرية 3 مليارات ريال.",
    "طلباتكم تجيكم أكثر من واتساب ولا من الموقع؟",
    "إذا حبيتوا الإطلاع على التفاصيل:",
    "https://nx.sa/landing/smart-business-website/?utm_source=isales&utm_medium=email&utm_campaign=contractors",
    "ويسعدنا مكالمة قصيرة لإستعراض التفاصيل. شاكرين وقتكم، ونتشرف بخدمتكم",
    "If you would like to view the details, we would be glad to have a short call. Thank you for your time; it would be a pleasure to serve you.",
  ].join("\n\n");
  assert.deepEqual(evaluateProofreading({ subject: "كيف يلقاكم العميل الجديد؟ | How do new clients find you?", body }), {
    ok: true, issues: [], reasons: [],
  });
});

test("no false positives: punctuation, line breaks, placeholders, emails", () => {
  // Same word across punctuation or a paragraph break is not a duplicate.
  assert.equal(evaluateProofreading({ body: "نخدم الرياض، الرياض وجدة." }).ok, true);
  assert.equal(evaluateProofreading({ body: "مرحبا بكم في NX.\n\nNX Solutions ترحب بكم." }).ok, true);
  assert.equal(evaluateProofreading({ body: "مرحبا {{company}}، راسلونا على info@nx.sa في أي وقت." }).ok, true);
  // A single opening verb is fine; so is a verb followed by a normal word.
  assert.equal(evaluateProofreading({ body: "لاحظنا أن عندكم فروع في جدة والرياض." }).ok, true);
});

test("assertProofreading throws the Arabic word-naming error", () => {
  assert.throws(() => assertProofreading({ body: "شفنا أعجبنا أن شركتكم قوية" }), /proofreading_double_verb/);
  assert.doesNotThrow(() => assertProofreading({ body: "شفنا أن شركتكم قوية" }));
});

test("proofreading section is canonical in the guide Claude reads", () => {
  const compiled = compileGuide(defaultMessageGuide(), "email");
  assert.match(compiled, /التدقيق اللغوي قبل الاعتماد — معتمد 2026-12-30/);
  assert.match(compiled, /صفر تنوين/);
  assert.match(compiled, /الفحص بالأنماط وحده ما يكفي/);
  // Stored guides that predate the section receive it in-memory on read.
  assert.match(guideSrc, /"التدقيق اللغوي قبل الاعتماد — معتمد 2026-12-30"\]\.includes\(s\.title\)/);
});

test("gate is wired into draft create, update and approve", () => {
  assert.match(emailsSrc, /if \(source !== "system"\) assertProofreading\(\{ subject: input\.subject, body: input\.body \}\)/);
  assert.match(emailsSrc, /assertProofreading\(\{ subject: input\.subject \?\? email\.subject, body: input\.body \?\? email\.body \}\)/);
  // approveEmail gates every source, incl. system journey drafts and bulk approve.
  const approve = emailsSrc.slice(emailsSrc.indexOf("export async function approveEmail"));
  assert.match(approve, /assertProofreading\(\{ subject: email\.subject, body: email\.body \}\)/);
});
