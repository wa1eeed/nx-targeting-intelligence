import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Signal Swiss identity tokens are the ui-ux-pro-max system, AA-darkened CTA", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /--primary: 221 83% 53%/); // #2563EB trust blue
  assert.match(css, /--accent-2: 21 90% 42%/); // orange CTA darkened for AA on white text
  assert.match(css, /--background: 210 40% 98%/); // #F8FAFC
  assert.match(css, /--radius: 0\.5rem/);
  assert.match(css, /Signal Swiss graph-paper/);
  assert.match(css, /\.signal-rail \{ background: #0f172a/);
  assert.doesNotMatch(css, /backdrop-filter: blur\(16px\)/);
});

test("shell is visibly new: ink rail, orange signal, actual NX logo, Tajawal kept", () => {
  const sidebar = read("src/components/sidebar.tsx");
  assert.match(sidebar, /signal-rail/);
  assert.match(sidebar, /bg-orange-500/);
  assert.match(sidebar, /NxLogo/);
  assert.match(read("src/components/nx-logo.tsx"), /\/nx-logo\.png/);
  assert.match(read("src/app/layout.tsx"), /Tajawal/);
  assert.match(read("src/components/bottom-nav.tsx"), /bg-slate-950/);
  assert.match(read("src/components/topbar.tsx"), /signal-topbar/);
});

test("components use sharp Signal geometry, not the old soft glass identity", () => {
  assert.match(read("src/components/ui/card.tsx"), /rounded-lg/);
  assert.match(read("src/components/ui/button.tsx"), /accent-2/);
  assert.match(read("src/components/page-header.tsx"), /border-b-2/);
  assert.match(read("src/components/stat-card.tsx"), /signal-kpi/);
});
