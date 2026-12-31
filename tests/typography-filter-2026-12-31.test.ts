import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");
function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(join(root, dir))) {
    const p = join(dir, e);
    if (statSync(join(root, p)).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}
test("type scale: nothing meaningful below 13px", () => {
  const cfg = read("tailwind.config.ts");
  assert.match(cfg, /xs: \["0\.8125rem"/); // 13px secondary floor
  assert.match(cfg, /sm: \["0\.875rem"/); // 14px UI/body
  assert.match(cfg, /base: \["0\.9375rem"/); // 15px reading
  for (const f of walk("src")) {
    assert.doesNotMatch(read(f), /text-\[(?:9|10|11|12)px\]/, f);
  }
  const css = read("src/app/globals.css");
  assert.match(css, /--text-caption: 0\.8125rem/);
  assert.match(css, /input, select, textarea \{ font-size: 16px; \}/); // no iOS zoom
  assert.match(css, /font-variant-numeric: tabular-nums/);
});
test("filter flicker: chosen value snapshot re-applied before paint", () => {
  const s = read("src/components/auto-filter-form.tsx");
  assert.match(s, /useLayoutEffect/);
  assert.match(s, /snapshot/);
  assert.match(s, /capture\(form\)/);
  // external navigation clears stale snapshot
  assert.match(s, /snapshot\.current\.clear\(\)/);
});
test("leads filters compact: stable widths + secondary collapsed", () => {
  const s = read("src/app/(app)/targeting/page.tsx");
  assert.match(s, /فلاتر إضافية/);
  assert.doesNotMatch(s, /<Select[^>]*className="min-h-11 w-auto"/);
  assert.match(s, /w-36 max-w-full shrink-0 truncate/);
});
