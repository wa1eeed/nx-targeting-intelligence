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
  // Owner-decision awaiting only: AI approve+send drafts are not a decision.
  assert.match(s, /lane=\$\{awaitingOwnerCount > 0 \? "awaiting" : "held"\}/);
});

test("queue lanes are mutually exclusive tabs, no composite decision lane", () => {
  const page = read("src/app/(app)/messages/page.tsx");
  assert.doesNotMatch(page, /key: "decision"/);
  assert.match(page, /كل رسالة تلقاها في قسم واحد بس/);
  const gates = read("src/lib/services/campaign-gates.ts");
  for (const label of ["يحتاج اعتمادك", "معتمدة، بتطلع لحالها", "طلعت", "مجدولة لاحقاً", "ناقصها محتوى", "ما وصلت"]) {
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

test("queue lane tabs are one scrollable row on mobile, never cut chips", () => {
  const s = read("src/app/(app)/messages/page.tsx");
  // Owner declutter 2026-12-29: tabs are one horizontal scroll row with
  // count circles (was a 2-column grid eating half the mobile screen).
  assert.match(s, /aria-label="أقسام الرسائل حسب حالتها" className="mb-4 flex gap-1\.5 overflow-x-auto/);
  assert.match(s, /shrink-0 items-center gap-2 rounded-\[10px\] border px-3\.5/); // tab never cut
  assert.match(s, /relative z-10 flex min-w-0 flex-wrap items-center gap-2/); // card actions wrap on mobile
  assert.match(s, /w-full whitespace-normal break-words text-\[13px\] font-bold/); // state sentence wraps
});

test("company page: opportunities are unified cards, no duplicate mini funnel", () => {
  const s = read("src/app/(app)/targeting/[id]/page.tsx");
  assert.match(s, /<OpportunityCard/);
  assert.doesNotMatch(s, /فرصها حسب المرحلة/);
});

test("global mobile safeguards: wrap anywhere, 16px inputs, card min-w-0", () => {
  assert.match(read("src/app/globals.css"), /overflow-wrap: anywhere/);
  assert.match(read("src/app/globals.css"), /input, select, textarea \{ font-size: 16px; \}/);
  assert.match(read("src/components/ui/card.tsx"), /min-w-0 rounded-xl/);
});

// Owner 2026-12-29: ordinal numbers on message tabs mean nothing — each
// tab carries a count circle with its real message count instead; zero
// shows muted, never hidden.
test("message tabs have count circles, no ordinal numbers", () => {
  const gates = read("src/lib/services/campaign-gates.ts");
  assert.doesNotMatch(gates, /label: "[123] ·/);
  const page = read("src/app/(app)/messages/page.tsx");
  assert.match(page, /laneCounts\[l\.key\]/);
  assert.match(page, /rounded-full/);
  assert.match(page, /رسالة`}/);
});

test("activity-image approval via MCP is growth-write guarded", () => {
  const tools = read("src/lib/mcp/tools.ts");
  assert.match(tools, /name: "approve_activity_images"/);
  const perms = read("src/lib/mcp-permissions.ts");
  assert.match(perms, /"approve_activity_images"/);
  const settings = read("src/lib/services/settings.ts");
  assert.match(settings, /approveActivityImagesAction/);
  assert.match(settings, /ما لها نشاط موثق/);
});
