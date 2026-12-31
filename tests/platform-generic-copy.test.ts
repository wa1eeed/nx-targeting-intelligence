import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { opportunityCriteria } from "../src/lib/qualification";

const root = new URL("../", import.meta.url).pathname;
const read = (p: string) => readFileSync(join(root, p), "utf8");

function walk(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const rel = join(dir, name);
    return statSync(join(root, rel)).isDirectory() ? walk(rel) : [rel];
  });
}

// Platform copy is generic/SaaS-ready (owner 2026-12-31): tenant identity
// comes from settings (signature/profile) or customer content, never from
// hardcoded platform strings. Allowlist: logo component/file, code comments,
// NXDOMAIN (DNS term), and public tenant pages (landing/booking/subscribe/
// unsubscribe — customer-facing identity, not platform copy).
const ALLOW = [
  "src/components/nx-logo.tsx",
  "src/app/landing/", "src/app/booking/", "src/app/subscribe/", "src/app/unsubscribe/",
  "src/app/login/page.tsx", // brand panel footer: tenant identity beside the real logo
];
const NX_COPY = /خدمة NX|منتجات NX|فريق NX|عروض NX|حساب NX|هوية NX|رسائل NX|حملات NX|NX Targeting|NX Solutions|إن إكس/;

test("no NX-specific platform copy in app/components/lib UI strings", () => {
  const files = [...walk("src/app/(app)"), ...walk("src/components"), ...walk("src/lib")]
    .filter((f) => /\.(tsx|ts)$/.test(f) && !ALLOW.some((a) => f.startsWith(a)));
  const offenders: string[] = [];
  for (const f of files) {
    read(f).split("\n").forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
      if (NX_COPY.test(code) && !/^\s*\*/.test(line)) offenders.push(`${f}:${i + 1}: ${line.trim().slice(0, 90)}`);
    });
  }
  assert.deepEqual(offenders, []);
});

test("qualification card says احتياج مؤكد لخدماتنا ومنتجاتنا — مثبت", () => {
  const { items } = opportunityCriteria({ fitScore: 80, qualification: { need: true } });
  const need = items.find((i) => i.key === "need")!;
  assert.equal(need.label, "احتياج مؤكد لخدماتنا ومنتجاتنا");
  assert.equal(need.hint, "مثبت");
});

test("sender identity comes from signature settings with a generic fallback", () => {
  for (const p of [
    "src/app/(app)/opportunities/[id]/page.tsx",
    "src/app/(app)/targeting/[id]/page.tsx",
    "src/components/outreach/hot-board.tsx",
  ]) {
    const s = read(p);
    assert.match(s, /signature\?\.team \|\| signature\?\.brand \|\| "فريقنا"|signature\.team \|\| signature\.brand \|\| "فريقنا"/);
  }
});

test("iSales wordmark: elegant mark, no NX Solutions subtitle anywhere in chrome", () => {
  const mark = read("src/components/isales-wordmark.tsx");
  assert.match(mark, /aria-label="iSales"/);
  assert.match(mark, /from-teal-500 to-sky-700/); // NX teal-blue gradient i
  assert.match(mark, /font-extrabold/);
  assert.match(mark, /font-semibold/); // weight contrast i vs Sales
  assert.match(mark, /tracking-\[-0\.02em\]/);
  assert.match(mark, /iconOnly/); // collapsed/narrow state
  assert.doesNotMatch(mark, /NX Solutions/);

  const sidebar = read("src/components/sidebar.tsx");
  assert.match(sidebar, /IsalesWordmark/);
  assert.doesNotMatch(sidebar, /NX Solutions/);
  const topbar = read("src/components/topbar.tsx");
  assert.match(topbar, /IsalesWordmark/);
  assert.match(topbar, /iconOnly/); // narrow mobile header: mark only
  assert.doesNotMatch(topbar, />iSales</);
});
