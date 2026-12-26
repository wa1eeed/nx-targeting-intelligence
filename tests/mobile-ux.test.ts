import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner mobile screenshots 2026-12-25: lane chips cut off, held badge
// overflowed the card in RTL, queue button landed on the empty awaiting
// lane while 27 held messages needed his decision, sales path unreadable.
test("needs-decision button deep-links to the lane holding the decisions", () => {
  const s = read("src/lib/services/live-status.ts");
  assert.match(s, /fixLabel: "افتح ما يحتاج قرارك"/);
  assert.match(s, /lane=\$\{awaitingCount > 0 \? "awaiting" : "held"\}/);
});

test("queue lanes are mutually exclusive tabs, no composite decision lane", () => {
  const page = read("src/app/(app)/messages/page.tsx");
  assert.doesNotMatch(page, /key: "decision"/);
  assert.match(page, /كل رسالة تلقاها في قسم واحد بس/);
  const gates = read("src/lib/services/campaign-gates.ts");
  for (const label of ["١ · يحتاج اعتمادك", "٢ · معتمدة، بتطلع لحالها", "٣ · طلعت", "مجدولة لاحقاً", "ناقصها محتوى", "ما وصلت"]) {
    assert.match(gates, new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("campaign form asks who approves sending, as a campaign setting", () => {
  const s = read("src/app/(app)/campaigns/campaign-form.tsx");
  assert.match(s, /CAMPAIGN_MODE_QUESTION/);
  assert.match(s, /CAMPAIGN_MODE_COPY\.ManualApproval/);
  assert.match(s, /CAMPAIGN_MODE_COPY\.RestrictedAutoSend/);
  assert.match(s, /type="radio" name="mode"/);
});

test("queue lane filters are a 2-column grid on mobile, never cut chips", () => {
  const s = read("src/app/(app)/messages/page.tsx");
  assert.match(s, /aria-label="أقسام الرسائل حسب حالتها" className="mb-4 grid grid-cols-2/);
  assert.match(s, /flex flex-col gap-3 xl:flex-row/); // card stacks on mobile
  assert.match(s, /max-w-full whitespace-normal break-words rounded-full/); // held badge wraps
});

test("sales path shows stage, bar and count in fixed columns", () => {
  const s = read("src/app/(app)/targeting/[id]/page.tsx");
  assert.match(s, /grid-cols-\[5\.5rem_1fr_2rem\]/);
  assert.match(s, /كل مرحلة بعدد الفرص فيها الآن/);
});

test("global mobile safeguards: wrap anywhere, 16px inputs, card min-w-0", () => {
  assert.match(read("src/app/globals.css"), /overflow-wrap: anywhere/);
  assert.match(read("src/app/globals.css"), /input, select, textarea \{ font-size: 16px; \}/);
  assert.match(read("src/components/ui/card.tsx"), /min-w-0 rounded-2xl/);
});
