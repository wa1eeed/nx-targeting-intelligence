import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

// WCAG contrast ratio (relative luminance).
function luminance(hex: string): number {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("AA small text: badge/status shades on white pass 4.5:1", () => {
  // Tailwind shades chosen in Wave 7 for badge + status small text.
  assert.ok(contrast("#047857", "#ffffff") >= 4.5, "emerald-700"); // success
  assert.ok(contrast("#92400e", "#ffffff") >= 4.5, "amber-800"); // warning
  assert.ok(contrast("#0369a1", "#ffffff") >= 4.5, "sky-700"); // info
  // The old shades failed — this is why they were replaced.
  assert.ok(contrast("#d97706", "#ffffff") < 4.5, "amber-600 failed AA");
});

test("AA small text: muted foreground on light background passes", () => {
  // --muted-foreground: 215 14% 39% ≈ #565f6e on --background ≈ #f2f4f8
  assert.ok(contrast("#565f6e", "#f2f4f8") >= 4.5);
  assert.ok(contrast("#1e3a5f", "#ffffff") >= 4.5, "NX primary text");
});

test("every app segment has loading + error states", () => {
  const segments = [
    "campaigns", "campaigns/[id]", "targeting", "targeting/[id]",
    "opportunities", "opportunities/[id]", "opportunities/board",
    "messages", "inbox", "social", "landing-pages", "followups",
    "insights", "tasks", "tasks/[id]", "settings", "search",
  ];
  for (const seg of segments) {
    assert.ok(existsSync(`src/app/(app)/${seg}/loading.tsx`), `${seg}/loading`);
    assert.ok(existsSync(`src/app/(app)/${seg}/error.tsx`), `${seg}/error`);
  }
  for (const pub of ["landing", "login", "unsubscribe"]) {
    assert.ok(existsSync(`src/app/${pub}/error.tsx`), `${pub}/error`);
  }
});

test("no 10/11px text remains in the app surfaces", () => {
  const files = ["src/components/ui/badge.tsx", "src/components/ui/pagination.tsx", "src/components/ui/tabs-lite.tsx"];
  for (const f of files) {
    assert.ok(!/text-\[(10|11)px\]/.test(readFileSync(f, "utf8")), f);
  }
});

test("reduced motion is respected globally", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.ok(css.includes("prefers-reduced-motion"));
  assert.ok(css.includes("animation: none"));
});

test("followups page: sections fail independently, journey due has no N+1", async () => {
  const fs = await import("node:fs");
  const page = fs.readFileSync("src/app/(app)/followups/page.tsx", "utf8");
  assert.match(page, /safeSection/);
  assert.match(page, /countUnifiedQueue\(\)\.catch/);
  const journey = fs.readFileSync("src/lib/services/journey.ts", "utf8");
  const due = journey.slice(journey.indexOf("export async function getJourneyDue"), journey.indexOf("export async function getScheduledJourneyActions"));
  assert.doesNotMatch(due, /await prisma\.emailMessage\.count/);
  assert.doesNotMatch(due, /await stepFired/);
  assert.match(due, /groupBy/);
});

test("mobile guards: overflow clip, dialog inset, badge LTR cap", async () => {
  const fs = await import("node:fs");
  assert.match(fs.readFileSync("src/app/globals.css", "utf8"), /overflow-x: clip/);
  assert.match(fs.readFileSync("src/components/ui/dialog.tsx", "utf8"), /100vw-2rem/);
  assert.match(fs.readFileSync("src/components/bottom-nav.tsx", "utf8"), /dir="ltr"/);
});
