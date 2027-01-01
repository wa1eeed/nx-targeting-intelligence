import test from "node:test";
import assert from "node:assert/strict";
import { withMedia, renderEmailHtml } from "../src/lib/services/emails";

const media = [
  { type: "image", url: "https://cdn.example/mep.webp", caption: "صورة نشاط: المقاولات الميكانيكية والتكييف" },
];

test("activity image is at the top, before the body, with no visible caption", () => {
  const html = withMedia("<p>مرحباً بكم</p>", media);
  assert.ok(html.indexOf("<img") < html.indexOf("مرحباً بكم"), "image before body");
  // Caption survives only as alt text, never as visible text under the image.
  assert.match(html, /alt="صورة نشاط: المقاولات الميكانيكية والتكييف"/);
  assert.equal(html.split("صورة نشاط").length - 1, 1);
  assert.doesNotMatch(html, /<span[^>]*>صورة نشاط/);
});

test("rendered email (send + preview share renderEmailHtml) keeps image first, caption invisible", () => {
  const html = renderEmailHtml("نص الرسالة", media, { language: "ar" });
  assert.ok(html.indexOf("<img") < html.indexOf("نص الرسالة"));
  assert.equal(html.split("صورة نشاط").length - 1, 1);
});

test("video links stay after the body; no media returns body unchanged", () => {
  const html = withMedia("<p>النص</p>", [
    { type: "video", url: "https://cdn.example/v.mp4", caption: "شاهد" },
    ...media,
  ]);
  assert.ok(html.indexOf("<img") < html.indexOf("النص"));
  assert.ok(html.indexOf("النص") < html.indexOf("شاهد"));
  assert.equal(withMedia("<p>النص</p>", []), "<p>النص</p>");
  assert.equal(withMedia("<p>النص</p>", null), "<p>النص</p>");
});
