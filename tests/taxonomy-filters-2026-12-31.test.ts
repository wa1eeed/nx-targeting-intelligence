import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  canonicalSector, sectorFacets, matchesSectorFilter,
  normalizeCompanyTaxonomy, planTaxonomyBackfill, OTHER,
} from "../src/lib/taxonomy";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

test("sectors: activity variants group under main sector incl. أخرى", () => {
  assert.equal(canonicalSector("وساطة عقارية"), "عقارات");
  assert.equal(canonicalSector("تحصيل ديون جهات التمويل واسترداد الأصول"), "مالية وتأمين");
  assert.equal(canonicalSector("مقاولات"), "مقاولات وبناء");
  assert.equal(canonicalSector("نشاط غريب غير معروف"), OTHER);
  assert.equal(canonicalSector(""), null);
  const sectors = sectorFacets(["وساطة عقارية", "عقارات", "مقاولات", "غريب", null]);
  assert.deepEqual(sectors.map((s) => [s.label, s.count]), [["عقارات", 2], ["مقاولات وبناء", 1], [OTHER, 1]]);
  assert.ok(matchesSectorFilter("وساطة عقارية", "عقارات"));
  assert.ok(matchesSectorFilter("نشاط خيالي", OTHER));
});

test("ingestion: sector normalized to main, raw preserved; city untouched by taxonomy", () => {
  const n = normalizeCompanyTaxonomy({ sector: "وساطة عقارية" });
  assert.deepEqual(n, { sector: "عقارات", sectorRaw: "وساطة عقارية", activity: "وساطة عقارية" });
  assert.equal(normalizeCompanyTaxonomy({ sector: "غريب", activity: "موجود" }).sector, OTHER);
});

test("sector backfill: mapping counts, review, idempotent", () => {
  const rows = [
    { id: "1", sector: "وساطة عقارية", activity: null },
    { id: "2", sector: "عقارات", activity: null },
    { id: "3", sector: "غريب", activity: "x" },
  ];
  const plan = planTaxonomyBackfill(rows);
  assert.ok(plan.sectorMapping.some((m) => m.raw === "وساطة عقارية" && m.canonical === "عقارات"));
  assert.deepEqual(plan.review.sectors, [{ raw: "غريب", count: 1 }]);
  const applied = rows.map((r) => ({ ...r, sectorRaw: null, ...(plan.updates.find((x) => x.id === r.id)?.data ?? {}) }));
  assert.equal(planTaxonomyBackfill(applied as any).changed, 0);
});

test("UI: sector simple native dropdown, city dropdown with search inside panel", () => {
  const page = read("src/app/(app)/targeting/page.tsx");
  assert.match(page, /<Select name="sector"/);
  assert.match(page, /كل القطاعات/);
  assert.match(page, /CitySearchDropdown name="city"/);
  assert.doesNotMatch(page, /SearchCombobox/);
  const city = read("src/components/ui/city-search-dropdown.tsx");
  assert.match(city, /كل المدن/);
  assert.match(city, /ابحث عن مدينة/);
  assert.match(city, /data-auto-filter-ignore/);
  assert.match(city, /o\.count/);
  assert.match(city, /selected \? selected\.label/);
  const companies = read("src/lib/services/companies.ts");
  assert.match(companies, /assign\("city", input\.city\)/); // stored as provided
  assert.match(companies, /storedCityFacets/);
  assert.doesNotMatch(companies, /canonicalCity|cityFacets/);
});
