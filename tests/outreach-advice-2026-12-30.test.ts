import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const guide = readFileSync("src/lib/services/message-guide.ts", "utf8");
const messages = readFileSync("src/app/(app)/messages/page.tsx", "utf8");

test("owner-approved outreach advice is canonical in the writing guide", () => {
  assert.match(guide, /صيغة الرسالة والاستهداف — معتمدة 2026-12-30/);
  assert.match(guide, /ألم واحد فقط/);
  assert.match(guide, /سؤال واحد سهل/);
  assert.match(guide, /ثلاث رسائل كحد أقصى/);
  assert.match(guide, /صباح يوم العمل اللي بعده، مو بعد ساعتين/);
  assert.match(guide, /الاستهداف جودة قبل كمية/);
});

test("suppression list shows bounced / complained / unsubscribed counts above it", () => {
  assert.match(messages, /ملخص أسباب المنع/);
  assert.match(messages, /ارتدت رسائلهم/);
  assert.match(messages, /اشتكوا/);
  assert.match(messages, /ألغوا اشتراكهم/);
  assert.match(messages, /suppressionCounts\[suppressionKind\(r\.reason\)\]/);
});
