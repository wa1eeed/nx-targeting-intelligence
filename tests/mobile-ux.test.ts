import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner mobile screenshots 2026-12-25: lane chips cut off, held badge
// overflowed the card in RTL, queue button landed on the empty awaiting
// lane while 27 held messages needed his decision, sales path unreadable.
test("needs-decision button deep-links to the lane holding the decisions", () => {
  const s = read("src/lib/services/live-status.ts");
  assert.match(s, /fixLabel: "افتح يحتاج قرارك"/);
  assert.match(s, /lane=decision/);
});

test("queue lane filters are a 2-column grid on mobile, never cut chips", () => {
  const s = read("src/app/(app)/messages/page.tsx");
  assert.match(s, /aria-label="مسارات قرار الطابور" className="mb-4 grid grid-cols-2/);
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
