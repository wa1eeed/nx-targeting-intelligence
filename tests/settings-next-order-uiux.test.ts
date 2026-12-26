import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("settings next-in-order matches scheduled_later lane definition", () => {
  const live = read("src/lib/services/live-status.ts");
  // Same lane definition as /messages?lane=scheduled_later
  assert.match(live, /sendHoldReason: "closing_held", holdUntil: \{ gt: now \}/);
  assert.match(live, /kind: "scheduled_later"/);
  assert.match(live, /scheduledLater: scheduledLaterCount/);
  // Approved-but-held is not «next»; stopped-campaign steps are not «next»
  assert.match(live, /Ready lane only/);
  assert.match(live, /if \(paused\) continue/);
  const panel = read("src/components/outreach/live-status-panel.tsx");
  assert.match(panel, /lane=scheduled_later/);
  assert.match(panel, /أقرب ٥ مواعيد إرسال فعلية/);
});

test("settings tabs preserve scroll position", () => {
  const shell = read("src/app/(app)/settings/settings-shell.tsx");
  assert.doesNotMatch(shell, /scrollTo/);
  assert.match(shell, /role="tablist"/);
  assert.match(shell, /aria-selected/);
  assert.match(shell, /sticky top-\[4\.5rem\]/);
});

test("ui-ux-pro-max style rules applied inside NX identity", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /touch-action: manipulation/);
  assert.match(css, /line-height: 1\.6/);
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(read("docs/UI-UX-PRO-MAX.md"), /ui-ux-pro-max/);
});
