import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Owner naming 2027-01-01: guides are rules — «قواعد الرسائل والإرسال» and
// «قواعد صفحات الهبوط» user-facing everywhere; old names must not return.
const OLD = ["دليل الرسائل", "دليل صياغة", "دليل كتابة الرسائل", "دليل صفحات العرض", "دليل تصميم صفحات", "دليل الهبوط"];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

test("old guide names are gone from user-facing source", () => {
  for (const f of walk("src")) {
    const t = readFileSync(f, "utf8");
    for (const old of OLD) assert.ok(!t.includes(old), `${f} still contains «${old}»`);
  }
});

test("new rule names and subtitles in settings; proof rule stays inside", () => {
  const page = readFileSync("src/app/(app)/settings/page.tsx", "utf8");
  assert.ok(page.includes("قواعد الرسائل والإرسال"));
  assert.ok(page.includes("القواعد اللي تكتب وترسل بها المنصة عنك، عدّلها مرة وتمشي على كل حملاتك"));
  assert.ok(page.includes("قواعد صفحات الهبوط"));
  assert.ok(page.includes("القواعد اللي تصمم وتنشر بها المنصة صفحات هبوطك، عدّلها مرة وتمشي على كل صفحاتك"));
  const guide = readFileSync("src/lib/services/message-guide.ts", "utf8");
  assert.ok(guide.includes("ممنوع إثبات مخترع أو أرقام بلا مصدر"));
});

test("reference templates UI gone; تعليمات معتمدة inside message rules", () => {
  const page = readFileSync("src/app/(app)/settings/page.tsx", "utf8");
  assert.ok(!page.includes("قوالب الرسائل والدروس"));
  assert.ok(!page.includes("TemplatesEditor"));
  assert.ok(page.includes("تعليمات معتمدة"));
  assert.ok(!page.includes("دروس معتمدة"));
  const editor = readFileSync("src/app/(app)/settings/lessons-editor.tsx", "utf8");
  assert.ok(editor.includes("مقترحة") && editor.includes("اعتماد التعليمة"));
});
