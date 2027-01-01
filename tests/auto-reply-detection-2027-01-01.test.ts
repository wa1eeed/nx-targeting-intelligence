import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classifyReply, isHumanReplyEmail, humanReplyWhere } from "../src/lib/reply-classify";

test("live miss: Automatic reply subject + Arabic receipt body is auto", () => {
  assert.equal(classifyReply({
    subject: "Automatic reply: مجالات المتطورة للتشغيل والصيانة: فرص مناقصات في مجالك",
    body: "Thank you for contacting WE FIX IT SA. We have received your email, and our team will get back to you shortly during working hours. شكرًا لتواصلكم. استلمنا رسالتكم، وسيتواصل معكم فريقنا في أقرب وقت خلال ساعات العمل.",
  }), "auto_reply");
  assert.equal(classifyReply({ subject: "تأكيد استلام آلي", body: "" }), "auto_reply");
  assert.equal(classifyReply({ subject: "رد تلقائي: خارج المكتب", body: "" }), "auto_reply");
  assert.equal(classifyReply({ subject: "Automated response", body: "This is an automated message." }), "auto_reply");
  assert.equal(classifyReply({ subject: "Re: عرضكم", body: "هذه رسالة آلية، تم استلام بريدكم وسيتواصل معكم فريقنا." }), "auto_reply");
});

test("headers: nested Resend payload and variants", () => {
  assert.equal(classifyReply({ subject: "Re: x", body: "hello", raw: { received: { headers: { "Auto-Submitted": "auto-replied" } } } }), "auto_reply");
  assert.equal(classifyReply({ subject: "Re: x", body: "hello", raw: { headers: [{ name: "X-Autoreply", value: "yes" }] } }), "auto_reply");
  assert.equal(classifyReply({ subject: "Re: x", body: "hello", raw: { webhook: { headers: { "x-autorespond": "1" } } } }), "auto_reply");
  assert.notEqual(classifyReply({ subject: "Re: x", body: "شكرا، نرغب بمكالمة", raw: { headers: { "Auto-Submitted": "no" } } }), "auto_reply");
});

test("human replies stay human (Inma not-now is not an auto receipt)", () => {
  const inma = "نشكركم على تواصلكم واهتمامكم بالتعاون مع شركة الإنماء الأولى للمقاولات. تم استلام عرضكم وحفظ بياناتكم لدينا، وسنتواصل معكم عند الحاجة لخدماتكم.";
  assert.notEqual(classifyReply({ subject: "Re: شركة الإنماء الأولى للمقاولات", body: inma }), "auto_reply");
  assert.notEqual(classifyReply({ subject: "Re: عرض", body: "استلمنا عرضكم وسندرسه ونرد عليكم الأسبوع الجاي بإذن الله" }), "auto_reply");
});

test("human-reply definition excludes auto everywhere", () => {
  assert.equal(isHumanReplyEmail({ direction: "Inbound", raw: { _classification: "auto_reply" } }), false);
  assert.equal(isHumanReplyEmail({ direction: "Inbound", raw: { _classification: "other" } }), true);
  assert.equal(isHumanReplyEmail({ direction: "Inbound", raw: {} }), true);
  const where = JSON.stringify(humanReplyWhere("ANYNULL"));
  assert.match(where, /ANYNULL/);
  assert.doesNotMatch(where, /auto_reply/);
  // Counters/funnel/journey use the one definition, not bare Inbound counts.
  for (const f of ["src/lib/services/stats.ts", "src/lib/services/campaigns.ts", "src/lib/services/journey.ts", "src/lib/services/notifications.ts"]) {
    assert.match(readFileSync(f, "utf8"), /humanReplyWhere\(Prisma\.AnyNull\)/, f);
  }
  const emails = readFileSync("src/lib/services/emails.ts", "utf8");
  assert.match(emails, /classification === "auto_reply" && m\.opportunityId/);
  assert.match(emails, /status === "Replied" \? \(sent \? "Contacted" : "Qualified"\)/);
});
