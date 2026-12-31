import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner verdict 2026-12-29: list cards were empty on one side and crowded
// on the other — a short meta line stuck to the start edge, dead space
// after it, badge crowding the title. Fix: labelled data columns with
// fixed widths on wide cards (aligned across the list), the same stats
// stacked as a divided grid on narrow cards, badge in the end zone.
test("EntityCard: stats columns keyed to card width, badge in end zone", () => {
  const s = read("src/components/ui/entity-card.tsx");
  assert.match(s, /\[container-type:inline-size\]/);
  assert.match(s, /@container_\(min-width:64rem\)/);
  assert.match(s, /export type EntityCardStat/);
  // stacked grid below the container breakpoint, inline columns above it
  assert.match(s, /order-5 grid w-full grid-cols-2/);
  assert.match(s, /border-s/);
  // badge is its own end-zone item, not inside the title row
  assert.match(s, /order-2 shrink-0 \[@container_\(min-width:64rem\)\]:order-3/);
  // click contract unchanged: stretched link, inner actions raised
  assert.match(s, /absolute inset-0 z-0/);
  assert.match(s, /relative z-10 order-3/);
});

test("opportunity/company/campaign lists carry data as stats, not meta lines", () => {
  const opp = read("src/app/(app)/opportunities/opportunity-card.tsx");
  assert.match(opp, /stats=\{\[/);
  assert.match(opp, /label: "القيمة التقديرية"/);
  assert.match(opp, /label: "المتابعة"/);
  assert.match(opp, /badge=\{<OpportunityStatusBadge/);
  const co = read("src/app/(app)/targeting/targeting-list.tsx");
  assert.match(co, /label: "قنوات التواصل"/);
  assert.match(co, /label: "الحملة"/);
  // full campaign name in tooltip, truncation visual only
  assert.match(co, /title=\{source \|\| undefined\}/);
  const ca = read("src/app/(app)/campaigns/page.tsx");
  assert.match(ca, /label: "من يقرر إن الرسالة تطلع"/);
  assert.match(ca, /label: "العملاء المحتملون"/);
});
