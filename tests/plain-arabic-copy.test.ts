import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { CAMPAIGN_MODE_COPY, CAMPAIGN_MODE_QUESTION } from "../src/lib/campaign-mode-copy";

test("approval choices say plainly who decides", () => {
  assert.equal(CAMPAIGN_MODE_QUESTION, "من يقرر إن الرسالة تطلع؟");
  assert.equal(CAMPAIGN_MODE_COPY.ManualApproval.title, "أنا أعتمد كل رسالة");
  assert.match(CAMPAIGN_MODE_COPY.ManualApproval.desc, /ما تطلع إلا إذا ضغطت اعتماد/);
  assert.equal(CAMPAIGN_MODE_COPY.RestrictedAutoSend.title, "الذكاء الاصطناعي يعتمد ويرسل");
  assert.match(CAMPAIGN_MODE_COPY.RestrictedAutoSend.desc, /بدون ما ينتظرك/);
  assert.match(CAMPAIGN_MODE_COPY.RestrictedAutoSend.desc, /المتابعة والرسالة الأخيرة تطلعان من نفسها/);
  assert.equal(CAMPAIGN_MODE_COPY.ResearchOnly.title, "بحث بس، بدون رسائل");
  assert.match(CAMPAIGN_MODE_COPY.ResearchOnly.desc, /ما نكتب رسائل، وما نرسل شيء/);
});

test("no screen uses the old look-alike approval labels", () => {
  const banned = ["اعتمادك قبل الإرسال", "إرسال آلي مقيّد", "بحث فقط", "من يعتمد الإرسال", "الإرسال التلقائي المقيّد", "اعتماد يدوي"];
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const p = join(dir, name);
      return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(name) ? [p] : [];
    });
  for (const file of walk("src")) {
    const s = readFileSync(file, "utf8");
    for (const phrase of banned) assert.ok(!s.includes(phrase), `${file} still says «${phrase}»`);
  }
});
