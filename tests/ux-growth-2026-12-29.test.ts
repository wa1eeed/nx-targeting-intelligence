import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner UX standard 2026-12-29, growth/tools group: no in-page counters,
// one card anatomy, advanced detail folded, settings grouped logically.
test("insights: no tab counters, advanced numbers folded, exact figures", () => {
  const page = read("src/app/(app)/insights/page.tsx");
  assert.doesNotMatch(page, /count:/);
  const funnel = read("src/app/(app)/insights/funnel-section.tsx");
  assert.match(funnel, /أرقام متقدمة للترتيب/);
  assert.match(funnel, /كم تقعد الفرصة في كل مرحلة؟/);
  const revenue = read("src/app/(app)/insights/revenue-section.tsx");
  assert.doesNotMatch(revenue, /\+ "k"/);
  const analytics = read("src/app/(app)/insights/analytics-section.tsx");
  assert.match(analytics, /نسبة الرد = اللي ردوا من اللي تواصلنا معهم/);
});

test("landing + search results use the one EntityCard anatomy", () => {
  assert.match(read("src/app/(app)/landing-pages/page.tsx"), /<EntityCard/);
  assert.match(read("src/app/(app)/search/page.tsx"), /<EntityCard/);
  // creation and growth are on-demand, not the first screen
  assert.match(read("src/app/(app)/landing-pages/page.tsx"), /صفحة عرض جديدة/);
  assert.match(read("src/app/(app)/landing-pages/page.tsx"), /المشتركون والزيارات والتحويل/);
});

test("social: status filter carries no counters, one badge per card", () => {
  const s = read("src/app/(app)/social/page.tsx");
  assert.doesNotMatch(s, /getSocialCounts/);
  assert.match(s, /p\.platform !== "tiktok"/);
  assert.match(read("src/app/(app)/social/tiktok-connection.tsx"), /النشر اليدوي يشتغل/);
});

test("settings: grouped sections, standard header, deep-link ids intact", () => {
  const page = read("src/app/(app)/settings/page.tsx");
  for (const id of ["setup","scheduling","business","writing","landing","sending","deliverability","triggers","booking","whatsapp","phone","connectors","webhooks","connect","storage","tools","sounds","templates","danger"]) {
    assert.match(page, new RegExp(`\\{ id: "${id}", label:`), id);
  }
  assert.match(page, /group: "الأساس"/);
  assert.match(page, /group: "النظام"/);
  assert.doesNotMatch(page, /LiveStatusPanel|grad-bg|sheen/);
  assert.match(page, /<PageHeader/);
});
