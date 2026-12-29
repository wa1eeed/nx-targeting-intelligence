import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");
const page = read("src/app/(app)/messages/page.tsx");
const filters = read("src/app/(app)/messages/queue-filters.tsx");
const actions = read("src/app/(app)/messages/message-actions.tsx");

// Owner visual verdict 2026-12-29: messages page header was crowded and
// the card carried competing badges/dates/buttons. These assertions pin
// the decluttered anatomy so it does not creep back.
test("header: title, one toolbar, tabs with count circles — nothing else", () => {
  assert.match(page, /<PageHeader icon=\{<Mail className="size-5" \/>\} title="الرسائل" \/>/);
  assert.doesNotMatch(page, /description="اعتمد الرسالة أو عدلها أو ارفضها/);
  assert.doesNotMatch(page, /وش يصير للرسالة/);
  // «عرض حسب الحملة» merged into the toolbar, no standalone toggle row.
  assert.match(filters, /عرض حسب الحملة/);
  assert.doesNotMatch(page, /view=campaigns" className="inline-flex min-h-11 items-center gap-1\.5 rounded-\[10px\] border/);
  // Count circles: clear, sized for 3 digits, zero never hidden.
  assert.match(page, /h-7 min-w-7 shrink-0 items-center justify-center rounded-full/);
  assert.match(page, /laneCounts\[l\.key\] \?\? 0/);
});

test("card: one state sentence, one date, details folded", () => {
  assert.doesNotMatch(page, /CompanyCardHead/); // chip row gone
  assert.match(page, /const stateSentence = frozen/);
  assert.match(page, /const primaryDate = sentenceHasDate/);
  assert.match(page, /<details className="relative z-10 mt-2 border-t/);
  assert.match(page, /التفاصيل/);
  // Journey/dates/pipeline live inside the fold, not on the card face.
  const fold = page.indexOf("التفاصيل");
  assert.ok(page.indexOf("<MessageJourneyPositionStrip") > fold);
  assert.ok(page.indexOf("<MessageDates email={e}") > fold);
  assert.ok(page.indexOf("<EmailPipeline") > fold);
});

test("actions: اعتماد is the primary, إرسال الآن only in «المزيد» menu", () => {
  assert.match(actions, /placement\?: "primary" \| "menu"/);
  assert.match(actions, /إرسال الآن/);
  assert.match(actions, /يطلع الحين، بدون انتظار وقت الإرسال/);
  // Queue card renders the menu placement for approved messages.
  assert.match(page, /placement="menu"/);
  assert.match(page, /<MessageMoreMenu/);
  // Destructive/secondary actions are menu items with 44px targets.
  assert.match(page, /const MENU_ITEM = "flex min-h-11 w-full/);
  assert.match(page, /تأجيل 3 أيام/);
});
