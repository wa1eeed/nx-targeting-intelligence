import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner tapped an opportunity card on mobile and nothing opened: only small
// inner links navigated. Cards now use a stretched primary link with inner
// interactive elements raised above it (relative z-10) — no nested anchors.
test("opportunity list card: whole card opens detail via EntityCard", () => {
  const s = read("src/app/(app)/opportunities/page.tsx");
  assert.match(s, /<OpportunityCard/);
  const card = read("src/app/(app)/opportunities/opportunity-card.tsx");
  // card = opportunity: short display name title, stretched link to detail
  assert.match(card, /opportunityDisplayName\(o\)/);
  assert.match(card, /href=\{`\/opportunities\/\$\{o\.id\}`\}/);
  assert.match(card, /ariaLabel=\{`فتح الفرصة: \$\{name\}`\}/);
  // company is context, its link raised above the stretched link
  assert.match(card, /pointer-events-auto relative z-10[^"]*hover:underline/);
  assert.match(card, /href=\{`\/targeting\/\$\{o\.companyId\}`\}/);
  // one stage badge only
  assert.match(card, /badge=\{<OpportunityStatusBadge/);
  assert.doesNotMatch(card, /PriorityBadge|OutreachBadge/);
});

test("opportunity board card: stretched link, company + move select raised", () => {
  const s = read("src/app/(app)/opportunities/board/board-client.tsx");
  assert.match(s, /aria-label=\{`فتح الفرصة: \$\{opportunityDisplayName\(c\)\}`\} className="absolute inset-0 z-0/);
  assert.match(s, /relative z-10 flex min-h-11 items-center truncate text-\[13px\]/); // company link
  assert.match(s, /<label className="relative z-10 mt-2 block">/); // move select
  assert.doesNotMatch(s, /\{c\.need\}/); // long need never on the board
});

test("company + campaign cards: full-card navigation via EntityCard", () => {
  const co = read("src/app/(app)/targeting/targeting-list.tsx");
  assert.match(co, /<EntityCard/);
  assert.match(co, /href=\{`\/targeting\/\$\{c\.id\}`\}/);
  assert.match(co, /ariaLabel=\{`فتح ملف العميل المحتمل: \$\{name\}`\}/);
  const ca = read("src/app/(app)/campaigns/page.tsx");
  assert.match(ca, /<EntityCard/);
  assert.match(ca, /ariaLabel=\{`فتح الحملة: \$\{c\.name\}`\}/);
});

test("message card: stretched link to opportunity, actions raised", () => {
  const s = read("src/app/(app)/messages/page.tsx");
  assert.match(s, /aria-label=\{`فتح الفرصة: \$\{subject\}`\} className="absolute inset-0 z-0/);
  assert.match(s, /relative z-10 flex min-w-0 flex-wrap items-center gap-2/); // actions row raised above stretched link
  assert.match(s, /<details className="relative z-10/);
});

test("no nested anchors in card components", () => {
  for (const f of [
    "src/app/(app)/opportunities/page.tsx",
    "src/app/(app)/opportunities/board/board-client.tsx",
    "src/app/(app)/targeting/targeting-list.tsx",
    "src/app/(app)/messages/page.tsx",
  ]) {
    const s = read(f);
    // A stretched link must be self-closing sibling, never wrapping content.
    for (const m of s.matchAll(/<Link[^>]*absolute inset-0[^>]*>/g)) {
      assert.ok(m[0].endsWith("/>"), `${f}: stretched link not self-closing: ${m[0]}`);
    }
  }
});
