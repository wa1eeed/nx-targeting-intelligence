import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { paginate, clampPage, parsePage } from "../src/components/ui/pagination";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("paginate clamps stale pages and slices correctly", () => {
  const items = Array.from({ length: 26 }, (_, i) => i + 1);
  assert.equal(clampPage(99, 26, 10), 3);
  assert.deepEqual(paginate(items, 3, 10).pageItems, [21, 22, 23, 24, 25, 26]);
  assert.deepEqual(paginate(items, 99, 10).pageItems, [21, 22, 23, 24, 25, 26]);
  assert.equal(paginate([], 5, 10).page, 1);
  assert.equal(parsePage("0"), 1);
  assert.equal(parsePage("x"), 1);
});

test("timeline counts scheduled-later from the single lane definition, panel scope", () => {
  const stats = read("src/lib/services/stats.ts");
  assert.match(stats, /queueLaneWhere\("scheduled_later", now\)/);
  assert.match(stats, /campaign: \{ is: \{ status: "Active", sendingPaused: false \} \}/);
  assert.match(stats, /closingTotal/);
  assert.match(stats, /deferredTotal/);
  assert.match(stats, /unstampedTotal/);
  const section = read("src/app/(app)/followups/schedule-section.tsx");
  assert.match(section, /متابعاتك الجاية/);
  assert.match(section, /رسائل بتطلع لحالها/);
  assert.match(section, /tab=outgoing&campaignId=__active__/);
  assert.doesNotMatch(section, /قادمة \(الكل\)/);
});

test("schedule tab badge uses ACTIVE_STATUSES parity with timeline due", () => {
  const page = read("src/app/(app)/followups/page.tsx");
  assert.match(page, /ACTIVE_STATUSES/);
  assert.doesNotMatch(page, /notIn: \["Won", "Lost"\]/);
});

test("every capped user list paginates with distinct params where lists share a page", () => {
  const files: Record<string, RegExp> = {
    "src/app/(app)/followups/schedule-section.tsx": /paramName=\{paramName\}|duePage/,
    "src/app/(app)/followups/retarget-section.tsx": /retargetPage/,
    "src/components/outreach/unified-queue.tsx": /queuePage/,
    "src/app/(app)/campaigns/page.tsx": /<Pagination/,
    "src/app/(app)/landing-pages/page.tsx": /leadsPage/,
    "src/app/(app)/social/page.tsx": /<Pagination/,
    "src/app/(app)/tasks/page.tsx": /opsPage/,
    "src/app/(app)/messages/page.tsx": /suppressionPage/,
    "src/app/(app)/inbox/page.tsx": /<Pagination/,
    "src/app/(app)/opportunities/page.tsx": /<Pagination/,
    "src/app/(app)/targeting/page.tsx": /<Pagination/,
  };
  for (const [f, re] of Object.entries(files)) assert.match(read(f), re, f);
  const pager = read("src/components/ui/pagination.tsx");
  assert.match(pager, /paramName = "page"/);
});

test("follow-up and retarget cards preview last/next message, page-scoped fetch", () => {
  assert.match(read("src/app/(app)/followups/schedule-section.tsx"), /OpportunityMessagePreview/);
  assert.match(read("src/app/(app)/followups/retarget-section.tsx"), /OpportunityMessagePreview/);
  const svc = read("src/lib/services/message-previews.ts");
  assert.match(svc, /opportunityId: \{ in: ids \}/);
  assert.match(read("src/components/outreach/opportunity-message-preview.tsx"), /معاينة آخر رسالة/);
  assert.match(read("src/components/outreach/opportunity-message-preview.tsx"), /معاينة القادمة/);
});

test("sidebar order is decision flow and type scale is readable", () => {
  const nav = read("src/components/nav-items.ts");
  assert.ok(nav.indexOf("/messages") < nav.indexOf("/opportunities"));
  assert.ok(nav.indexOf("/followups") < nav.indexOf("/campaigns"));
  const sidebar = read("src/components/sidebar.tsx");
  assert.match(sidebar, /IsalesWordmark className="text-\[19px\]"/);
  assert.match(sidebar, /aria-current/);
  assert.doesNotMatch(read("src/app/globals.css"), /letter-spacing: -/);
});

test("inbox counters live in the sidebar only, not duplicated in-page", () => {
  assert.match(read("src/lib/services/emails.ts"), /open_\$\{c\}/);
  assert.doesNotMatch(read("src/app/(app)/inbox/page.tsx"), /open_interested/);
});

test("inbox requested-stop / needs-review scenarios tell the truth", () => {
  const perm = read("src/lib/mcp-permissions.ts");
  assert.match(perm, /ما انمنع لحاله/);
  assert.doesNotMatch(perm, /العنوان في قائمة المنع والمسار متوقف/);
  assert.match(perm, /مو واضح وش يقصد العميل/);
  const inbox = read("src/app/(app)/inbox/page.tsx");
  assert.match(inbox, /إيقاف التواصل نهائياً/);
  assert.match(inbox, /تغيير التصنيف لحاله ما يمنع العميل ولا يرسل له شيء/);
});

test("inbox archive/trash boxes, permanent delete only from trash", () => {
  const svc = read("src/lib/services/emails.ts");
  assert.match(svc, /inboxBoxWhere/);
  assert.match(svc, /not_in_trash/);
  assert.match(svc, /emptyInboxTrash/);
  const inbox = read("src/app/(app)/inbox/page.tsx");
  for (const label of ["الأرشيف", "السلة", "أرشفة", "نقل للسلة", "إعادة لردود العملاء", "استعادة لردود العملاء", "حذف نهائي", "إفراغ السلة"]) {
    assert.match(inbox, new RegExp(label), label);
  }
});

test("toasts sit at top and disappear after 3 seconds", () => {
  const toaster = read("src/components/toaster.tsx");
  assert.match(toaster, /top-\[max\(0\.75rem,env\(safe-area-inset-top\)\)\]/);
  assert.match(toaster, /, 3000\)/);
  assert.doesNotMatch(toaster, /bottom-24/);
});

test("interaction sounds: synthesized, mute in settings, toast cues", () => {
  const sounds = read("src/lib/sounds.ts");
  assert.match(sounds, /AudioContext/);
  assert.match(sounds, /nx-sounds-muted/);
  assert.match(sounds, /soundForFlash/);
  assert.match(read("src/components/toaster.tsx"), /playSound\(soundForFlash/);
  assert.match(read("src/app/(app)/settings/page.tsx"), /SoundSettings/);
  assert.match(read("src/app/(app)/settings/sound-settings.tsx"), /اكتمه/);
});

test("card spacing standard: 20px mobile / 24px desktop inset everywhere", () => {
  const card = read("src/components/ui/card.tsx");
  assert.match(card, /px-5 pt-5 pb-3 sm:px-6 sm:pt-6/);
  assert.match(card, /px-5 pb-5 pt-0 sm:px-6 sm:pb-6/);
});

test("page contradictions audit P0 fixes", () => {
  const messages = read("src/app/(app)/messages/page.tsx");
  assert.match(messages, /مؤجلة بقرارك لين/);
  assert.match(messages, /ما بتطلع لحالها/);
  assert.match(messages, /Frozen campaigns never sit in pending/);
  assert.match(read("src/lib/services/opportunities.ts"), /counter must reproduce its number/);
  assert.match(read("src/lib/services/emails.ts"), /Unclassified replies display/);
});
