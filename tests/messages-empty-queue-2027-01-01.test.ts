import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync("src/app/(app)/messages/page.tsx", "utf8");

describe("messages empty queue (owner 2027-01-01)", () => {
  it("hides sending-window countdown and daily goal when outgoing queue is empty", () => {
    expect(page).toContain('tab === "outgoing" && (tabCounts.outgoing ?? 0) > 0 && (heroCountdown || goal)');
  });
  it("explains zero tabs when pending messages belong to stopped campaigns", () => {
    expect(page).toContain("رسالة معلّقة لحملات موقوفة");
    expect(page).toContain("frozenPendingCount");
  });
});
