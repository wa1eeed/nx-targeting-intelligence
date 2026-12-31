import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contactChannels } from "../src/lib/contact-channels";

test("channels: present gets action href, absent gets ما فيه tooltip", () => {
  const ch = contactChannels({ email: "info@x.sa", whatsapp: "0551234567", website: "x.sa" });
  const by = Object.fromEntries(ch.map((c) => [c.key, c]));
  assert.equal(by.email.href, "mailto:info@x.sa");
  assert.equal(by.whatsapp.href, "https://wa.me/966551234567");
  assert.equal(by.whatsapp.external, true);
  assert.equal(by.phone.present, false);
  assert.equal(by.phone.tooltip, "ما فيه رقم هاتف");
  assert.equal(by.website.href, "https://x.sa");
});

test("channels: sales email and mobile count, empty company all absent", () => {
  const ch = contactChannels({ salesEmail: "s@x.sa", mobile: "+966551234567" });
  assert.equal(ch.find((c) => c.key === "email")?.present, true);
  assert.equal(ch.find((c) => c.key === "phone")?.href, "tel:+966551234567");
  assert.ok(contactChannels({}).every((c) => !c.present && c.tooltip.startsWith("ما فيه")));
});

test("one icon component reused in leads list, opportunity card, lead header; no channel words", () => {
  const list = readFileSync("src/app/(app)/targeting/targeting-list.tsx", "utf8");
  const card = readFileSync("src/app/(app)/opportunities/opportunity-card.tsx", "utf8");
  const lead = readFileSync("src/app/(app)/targeting/[id]/page.tsx", "utf8");
  for (const s of [list, card, lead]) assert.match(s, /ContactChannelIcons/);
  assert.doesNotMatch(list, /channelWords/);
  const comp = readFileSync("src/components/outreach/contact-channel-icons.tsx", "utf8");
  assert.match(comp, /stopPropagation/);
  assert.match(comp, /aria-label=\{ch\.tooltip\}/);
  assert.match(comp, /rotate-45/);
});

test("icons: unified colour, small line glyphs in 32px chip, 44px touch", () => {
  const comp = readFileSync("src/components/outreach/contact-channel-icons.tsx", "utf8");
  // no multi-colour filled circles (owner correction)
  assert.doesNotMatch(comp, /25D366|bg-blue|bg-violet|bg-amber|PRESENT_STYLE/);
  assert.match(comp, /size-\[18px\]/); // glyph ~18px
  assert.match(comp, /size-8/); // 32px neutral chip
  assert.match(comp, /bg-primary\/10 text-primary/); // unified colour
  assert.match(comp, /text-muted-foreground\/45/); // absent muted gray
  assert.match(comp, /size-11/); // 44px touch via padding
  assert.match(comp, /strokeWidth=\{1\.8\}/); // elegant line icons
});
