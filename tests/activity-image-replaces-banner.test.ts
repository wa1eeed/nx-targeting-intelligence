import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { effectiveEmailAssets } from "../src/lib/email-assets";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner 2026-12-27: approved contractor mail showed the OLD campaign banner,
// not the generated activity image. Live audit: 21 approved with no own
// media inherited the banner alone; others carried activity image + banner
// merged. Own media must REPLACE campaign default media everywhere.
const banner = [{ type: "image", url: "https://cdn.example/old-banner.jpg", caption: "NX" }];
const activity = [{ type: "image", url: "https://cdn.example/construction.webp", caption: "Business Hub" }];
const campaign = { defaultMedia: banner, defaultAttachments: [{ filename: "brochure.pdf", url: "https://cdn.example/b.pdf" }] };

test("own activity image replaces the campaign banner, attachments still inherit", () => {
  const a = effectiveEmailAssets({ media: activity, attachments: [], inheritCampaignAssets: true, campaign });
  assert.deepEqual(a.media.map((m) => m.url), ["https://cdn.example/construction.webp"]);
  assert.deepEqual(a.attachments.map((x) => x.filename), ["brochure.pdf"]);
});

test("no own media falls back to campaign default; opt-out inherits nothing", () => {
  assert.deepEqual(
    effectiveEmailAssets({ media: [], inheritCampaignAssets: true, campaign }).media.map((m) => m.url),
    ["https://cdn.example/old-banner.jpg"]);
  assert.deepEqual(
    effectiveEmailAssets({ media: [], inheritCampaignAssets: false, campaign }).media, []);
  assert.deepEqual(
    effectiveEmailAssets({ media: activity, inheritCampaignAssets: false, campaign }).media.map((m) => m.url),
    ["https://cdn.example/construction.webp"]);
});

test("send and test-send use the same effective-assets definition as preview", () => {
  const s = read("src/lib/services/emails.ts");
  assert.equal((s.match(/effectiveEmailAssets\(email as any\)/g) ?? []).length, 2);
  assert.doesNotMatch(s, /mergeMedia\(email\.media, email\.campaign/);
});
