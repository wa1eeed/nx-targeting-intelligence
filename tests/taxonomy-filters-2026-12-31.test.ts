import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  canonicalSector, canonicalCity, sectorFacets, cityFacets,
  matchesSectorFilter, matchesCityFilter, facetMatchesQuery,
  normalizeCompanyTaxonomy, planTaxonomyBackfill, OTHER,
} from "../src/lib/taxonomy";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

test("sectors: activity variants group under canonical main sector", () => {
  assert.equal(canonicalSector("وساطة عقارية"), "عقارات");
  assert.equal(canonicalSector("وساطة وإدارة أملاك"), "عقارات");
  assert.equal(canonicalSector("تحصيل ديون جهات التمويل واسترداد الأصول"), "مالية وتأمين");
  assert.equal(canonicalSector("سحب ونقل المركبات بين المدن"), "نقل ومركبات");
  assert.equal(canonicalSector("مقاولات"), "مقاولات وبناء");
  assert.equal(canonicalSector("نشاط غريب غير معروف"), OTHER);
  assert.equal(canonicalSector(""), null);
});

test("cities: Arabic/English/composite variants canonicalize", () => {
  assert.equal(canonicalCity("Riyadh"), "الرياض");
  assert.equal(canonicalCity("الرياض"), "الرياض");
  assert.equal(canonicalCity("Jeddah"), "جدة");
  assert.equal(canonicalCity("الرياض، جدة، الخبر"), "الرياض");
  assert.equal(canonicalCity("المبرز (الأحساء)"), "الأحساء");
  assert.equal(canonicalCity("بريدة، القصيم"), "بريدة");
  assert.equal(canonicalCity("مدينة خيالية"), OTHER);
});

test("facets: deduplicated with counts, sectors by count, top cities first, أخرى last", () => {
  const sectors = sectorFacets(["وساطة عقارية", "عقارات", "مقاولات", "غريب", null, ""]);
  assert.deepEqual(sectors.map((s) => [s.label, s.count]), [["عقارات", 2], ["مقاولات وبناء", 1], [OTHER, 1]]);
  const cities = cityFacets(["Jeddah", "Riyadh", "الرياض", "الخفجي", "مجهولة"]);
  assert.deepEqual(cities.map((c) => [c.label, c.count]), [["الرياض", 2], ["جدة", 1], ["الخفجي", 1], [OTHER, 1]]);
  const riyadh = cities[0];
  assert.ok(facetMatchesQuery(riyadh, "riy"));
  assert.ok(facetMatchesQuery(riyadh, "رياض"));
  assert.ok(!facetMatchesQuery(riyadh, "جدة"));
});

test("filter accuracy: canonical and legacy raw values both match", () => {
  assert.ok(matchesCityFilter("Riyadh", "الرياض"));
  assert.ok(matchesCityFilter("الرياض", "Riyadh")); // old link
  assert.ok(!matchesCityFilter("Jeddah", "الرياض"));
  assert.ok(matchesSectorFilter("وساطة عقارية", "عقارات"));
  assert.ok(matchesSectorFilter("نشاط خيالي", OTHER));
  assert.ok(matchesCityFilter("مدينة خيالية", OTHER));
});

test("ingestion normalization preserves raw, fills activity", () => {
  const n = normalizeCompanyTaxonomy({ sector: "وساطة عقارية", city: "Riyadh" });
  assert.deepEqual(n, { sector: "عقارات", sectorRaw: "وساطة عقارية", activity: "وساطة عقارية", city: "الرياض", cityRaw: "Riyadh" });
  const unknown = normalizeCompanyTaxonomy({ sector: "غريب", city: "خيالية", activity: "موجود" });
  assert.equal(unknown.sector, OTHER);
  assert.equal(unknown.city, OTHER);
  assert.equal(unknown.activity, undefined); // supplied activity kept by caller
});

test("backfill: mapping counts, review list, idempotent", () => {
  const rows = [
    { id: "1", sector: "وساطة عقارية", city: "Riyadh", activity: null },
    { id: "2", sector: "عقارات", city: "الرياض", activity: null },
    { id: "3", sector: "غريب", city: "خيالية", activity: "x" },
  ];
  const plan = planTaxonomyBackfill(rows);
  assert.equal(plan.changed, 3);
  assert.ok(plan.sectorMapping.some((m) => m.raw === "وساطة عقارية" && m.canonical === "عقارات" && m.count === 1));
  assert.ok(plan.cityMapping.some((m) => m.raw === "Riyadh" && m.canonical === "الرياض"));
  assert.deepEqual(plan.review.cities, [{ raw: "خيالية", count: 1 }]);
  // Apply then re-plan: zero further changes.
  const applied = rows.map((r) => {
    const u = plan.updates.find((x) => x.id === r.id);
    return { ...r, sectorRaw: null, cityRaw: null, ...(u?.data ?? {}) };
  });
  const again = planTaxonomyBackfill(applied as any);
  assert.equal(again.changed, 0);
  assert.equal(again.unchanged, 3);
});

test("combobox replaces native sector/city selects; write paths normalize", () => {
  const page = read("src/app/(app)/targeting/page.tsx");
  assert.match(page, /SearchCombobox name="sector"/);
  assert.match(page, /SearchCombobox name="city"/);
  assert.doesNotMatch(page, /<Select name="(sector|city)"/);
  const combo = read("src/components/ui/search-combobox.tsx");
  assert.match(combo, /role="combobox"/);
  assert.match(combo, /ArrowDown/);
  assert.match(combo, /data-auto-filter-ignore/);
  assert.match(combo, /o\.count/); // count beside option
  const companies = read("src/lib/services/companies.ts");
  assert.match(companies, /normalizeCompanyTaxonomy\(input\)/);
  assert.match(companies, /runTaxonomyBackfill/);
  assert.match(companies, /sectorRaw/);
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /sectorRaw/);
  assert.match(schema, /cityRaw/);
});
