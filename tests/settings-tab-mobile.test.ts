import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner 2026-12-27: settings tab «وقت الإرسال وحدوده» would not open on
// mobile. The horizontal strip hid tabs off-screen and the desktop
// scroll-preserve delta landed the opened (shorter) panel off-screen.
test("mobile settings tabs: all reachable, opened panel brought into view", () => {
  const s = read("src/app/(app)/settings/settings-shell.tsx");
  assert.match(s, /flex flex-wrap gap-1 sm:flex-nowrap sm:overflow-x-auto/);
  assert.match(s, /basis-\[46%\]/);
  assert.match(s, /sm:sticky sm:top-16/);
  assert.doesNotMatch(s, /className="sticky top-16/);
  assert.match(s, /window\.innerWidth < 768/);
  assert.match(s, /pendingActivate/);
  assert.match(s, /panelRefs/);
  // Desktop preserve + APG pattern untouched.
  assert.match(s, /pendingStripTop/);
  assert.match(s, /role="tablist"/);
  assert.match(s, /aria-controls/);
});
