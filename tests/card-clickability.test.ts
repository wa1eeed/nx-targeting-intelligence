import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner tapped an opportunity card on mobile and nothing opened: only small
// inner links navigated. Cards now use a stretched primary link with inner
// interactive elements raised above it (relative z-10) — no nested anchors.
test("opportunity list card: whole card opens detail via stretched link", () => {
  const s = read("src/app/(app)/opportunities/page.tsx");
  assert.match(s, /aria-label=\{`فتح الفرصة: \$\{o\.need\}`\} className="absolute inset-0 z-0/);
  assert.match(s, /فتح الفرصة/);
  // company link + delete stay clickable above the overlay
  assert.match(s, /pointer-events-auto relative z-10[^"]*font-bold/);
  assert.match(s, /relative z-10 shrink-0"><DeleteOpportunity/);
  // press state + 44px
  assert.match(s, /min-h-11[^"]*press/);
});

test("opportunity board card: stretched link, company + move select raised", () => {
  const s = read("src/app/(app)/opportunities/board/board-client.tsx");
  assert.match(s, /aria-label=\{`فتح الفرصة: \$\{c\.need\}`\} className="absolute inset-0 z-0/);
  assert.match(s, /relative z-10 flex min-h-11 items-center text-xs/); // company link
  assert.match(s, /<label className="relative z-10 mt-2 block">/); // move select
  assert.match(s, /فتح الفرصة<ChevronLeft/);
});

test("company + campaign cards: full-card navigation with hint", () => {
  const co = read("src/app/(app)/targeting/targeting-list.tsx");
  assert.match(co, /aria-label=\{`فتح الشركة: \$\{name\}`\} className="absolute inset-0 z-0/);
  assert.match(co, /فتح الشركة/);
  const ca = read("src/app/(app)/campaigns/page.tsx");
  assert.match(ca, /aria-label=\{`فتح الحملة: \$\{c\.name\}`\}/);
  assert.match(ca, /فتح الحملة/);
});

test("message card: stretched link to opportunity, actions raised", () => {
  const s = read("src/app/(app)/messages/page.tsx");
  assert.match(s, /aria-label=\{`فتح الفرصة: \$\{subject\}`\} className="absolute inset-0 z-0/);
  assert.match(s, /relative z-10 flex min-w-0 flex-col items-stretch/); // actions column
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
