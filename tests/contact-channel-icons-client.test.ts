import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Regression 2026-12-31: ContactChannelIcons carried onClick without
// "use client"; server-rendered opportunity cards (opportunities list +
// campaign detail) crashed with a load error.
test("components with event handlers declare use client", () => {
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".tsx")) {
        const src = readFileSync(path, "utf8");
        if (/on(Click|Change|Submit|Input)=/.test(src) && !src.slice(0, 200).includes('"use client"')) offenders.push(path);
      }
    }
  };
  walk("src/components");
  assert.deepEqual(offenders, []);
});
