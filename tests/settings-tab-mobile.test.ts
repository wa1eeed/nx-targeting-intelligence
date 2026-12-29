import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolvePanelId } from "../src/app/(app)/settings/panel-id";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner 2026-12-27: settings tab «وقت الإرسال وحدوده» would not open on
// mobile. The horizontal strip hid tabs off-screen and the desktop
// scroll-preserve delta landed the opened (shorter) panel off-screen.
test("mobile settings tabs: all reachable, opened panel brought into view", () => {
  const s = read("src/app/(app)/settings/settings-shell.tsx");
  // Grouped rail: every section visible under its group, no hidden overflow strip.
  assert.match(s, /role="group" aria-label=\{g\.label\}/);
  assert.match(s, /basis-\[46%\]/);
  assert.match(s, /lg:grid-cols-\[15rem_minmax\(0,1fr\)\]/);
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

// Owner 2026-12-27 (after PR #44 deployed): «وقت الإرسال وحدوده» selected,
// scrolled down, nothing appears. Root cause: the page is a Server
// Component, so children reach the client shell as rendered
// <section data-section="…"> elements with NO id prop; reading props.id
// gave every panel id "" and hid all of them.
test("server-rendered panels resolve identity from data-section, scheduling visible", () => {
  const page = read("src/app/(app)/settings/page.tsx");
  const sectionIds = [...page.matchAll(/\{ id: "([a-z]+)", label:/g)].map((m) => m[1]);
  const panelIds = [...page.matchAll(/<Section id="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(panelIds, sectionIds, "panels and tabs must stay in the same order");
  // Simulate exactly what crosses the server→client boundary.
  const rendered = panelIds.map((id) => ({ "data-section": id }));
  const resolved = rendered.map((props, i) => resolvePanelId(props, i, sectionIds));
  assert.deepEqual(resolved, sectionIds);
  const active = "scheduling";
  assert.deepEqual(
    resolved.filter((id) => id === active),
    ["scheduling"],
    "exactly the scheduling panel is unhidden",
  );
  // Fallbacks: explicit id wins, unknown/missing falls back to order.
  assert.equal(resolvePanelId({ id: "scheduling" }, 0, sectionIds), "scheduling");
  assert.equal(resolvePanelId({}, sectionIds.indexOf("scheduling"), sectionIds), "scheduling");
  assert.equal(resolvePanelId({ "data-section": "nope" }, sectionIds.indexOf("scheduling"), sectionIds), "scheduling");
  const shell = read("src/app/(app)/settings/settings-shell.tsx");
  assert.match(shell, /resolvePanelId\(child\.props, index/);
  assert.doesNotMatch(shell, /const id = child\.props\.id/);
});
