import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filterParamsFromEntries, SEARCH_DEBOUNCE_MS } from "../src/lib/auto-filter";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner 2026-12-31: filters apply immediately on change, platform-wide —
// no «تطبيق» button; search debounced; URL params update, list/counts
// refresh, subtle loading state.
test("filter params: empties dropped, search trimmed, pagination reset", () => {
  const p = filterParamsFromEntries([
    ["q", "  مقاولات "], ["sector", ""], ["campaignId", "abc"],
    ["page", "3"], ["leadsPage", "2"], ["bucket", "qualified"],
  ]);
  assert.equal(p.get("q"), "مقاولات");
  assert.equal(p.get("campaignId"), "abc");
  assert.equal(p.get("bucket"), "qualified");
  assert.equal(p.has("sector"), false);
  assert.equal(p.has("page"), false);
  assert.equal(p.has("leadsPage"), false);
  assert.ok(SEARCH_DEBOUNCE_MS >= 250 && SEARCH_DEBOUNCE_MS <= 600);
});

test("every filter toolbar auto-applies, no apply button left", () => {
  const pages = [
    "src/app/(app)/targeting/page.tsx",
    "src/app/(app)/opportunities/page.tsx",
    "src/app/(app)/inbox/page.tsx",
    "src/app/(app)/landing-pages/page.tsx",
    "src/components/outreach/hot-board.tsx",
  ];
  for (const page of pages) {
    const s = read(page);
    assert.match(s, /<AutoFilterForm/, page);
    assert.doesNotMatch(s, /method="get"/, page);
    assert.doesNotMatch(s, />تطبيق</, page);
    assert.doesNotMatch(s, />تصفية</, page);
    assert.doesNotMatch(s, />ابحث</, page);
    assert.doesNotMatch(s, />صفِّ</, page);
  }
  const form = read("src/components/auto-filter-form.tsx");
  assert.match(form, /HTMLSelectElement/); // selects apply on change
  assert.match(form, /SEARCH_DEBOUNCE_MS/); // search debounced
  assert.match(form, /router\.replace/); // URL params update, scroll kept
  assert.match(form, /scroll: false/);
  assert.match(form, /aria-busy/); // subtle loading state
  // messages queue search debounces too, campaign select already instant
  const queue = read("src/app/(app)/messages/queue-filters.tsx");
  assert.match(queue, /SEARCH_DEBOUNCE_MS/);
  assert.doesNotMatch(queue, /aria-label="بحث"/);
});

test("leads column is «الحملة» and filter is «كل الحملات»", () => {
  const list = read("src/app/(app)/targeting/targeting-list.tsx");
  assert.match(list, /label: "الحملة"/);
  assert.doesNotMatch(list, /label: "المصدر"/);
  assert.match(list, /title=\{source \|\| undefined\}/); // full name tooltip
  const page = read("src/app/(app)/targeting/page.tsx");
  assert.match(page, /<option value="">كل الحملات<\/option>/); // native select, owner clarification 2026-12-31
  assert.doesNotMatch(page, /كل حملات المصدر|حملة المصدر/);
});
