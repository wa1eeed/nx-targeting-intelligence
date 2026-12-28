import { test } from "node:test";
import assert from "node:assert/strict";
import { toSafeEmailHtml, htmlToPlainText } from "../src/lib/sanitize-html";

const body = `السلام عليكم فريق الشركة،

معكم فريق NX Solutions. بنختصر عليكم الفكرة.

إذا حبيتوا تشوفون النظام كامل، هذي صفحته:
https://nx.sa/landing/smart-business-website/?utm_source=isales&utm_medium=email

Dear Company team,

This is the NX Solutions team. We will keep this brief.

If you would like to see the full system, here is its page:
https://nx.sa/landing/smart-business-website/?utm_source=isales&utm_medium=email`;

test("Arabic RTL/right, English LTR/left, one divider between sections", () => {
  const html = toSafeEmailHtml(body);
  assert.ok(html.includes('<p dir="rtl" style="margin:0 0 14px;direction:rtl;text-align:right;">السلام عليكم'));
  assert.ok(html.includes('<p dir="ltr" style="margin:0 0 14px;direction:ltr;text-align:left;">Dear Company team,'));
  assert.equal((html.match(/<hr /g) || []).length, 1);
  assert.ok(html.indexOf("<hr") > html.indexOf("بنختصر"));
  assert.ok(html.indexOf("<hr") < html.indexOf("Dear Company"));
});

test("links render as buttons; raw URL is never visible text", () => {
  const html = toSafeEmailHtml(body);
  assert.ok(html.includes("شوف النظام كامل"));
  assert.ok(html.includes("See the full system"));
  assert.ok(!/>https?:\/\//.test(html));
  assert.equal((html.match(/href="https:\/\/nx\.sa\/landing/g) || []).length, 2);
});

test("plain-text part keeps the real link target and divider", () => {
  const text = htmlToPlainText(toSafeEmailHtml(body));
  assert.ok(text.includes("شوف النظام كامل: https://nx.sa/landing/smart-business-website/?utm_source=isales&utm_medium=email"));
  assert.ok(text.includes("---"));
});

test("single-language mail gets no divider", () => {
  assert.ok(!toSafeEmailHtml("السلام عليكم\n\nشكراً لكم").includes("<hr"));
});
