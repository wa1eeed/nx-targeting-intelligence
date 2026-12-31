import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Deep audit 2026-12-26 (scopes A surfaces / B state matrix / C counters):
// paused/frozen work must not leak into any live surface, and the holes
// around the send gate (re-approve, orphaning, expiring holds, ResearchOnly)
// are closed.

test("approveEmail refuses non-draft mail (no re-arming sent messages)", () => {
  const s = read("src/lib/services/emails.ts");
  assert.match(s, /email\.status !== "Draft"/);
  assert.match(s, /not_approvable/);
});

test("draft creation inherits opportunity campaign and refuses ResearchOnly", () => {
  const s = read("src/lib/services/emails.ts");
  assert.match(s, /campaignId = opp\?\.campaignId/);
  assert.match(s, /campaign_research_only/);
});

test("journey_stopped hold never expires on a stale holdUntil", async () => {
  const { isHeld } = await import("../src/lib/services/campaign-gates");
  const past = new Date(Date.now() - 86400000);
  assert.equal(isHeld({ sendHoldReason: "journey_stopped", holdUntil: past }), true);
  assert.equal(isHeld({ sendHoldReason: "human_review_overdue", holdUntil: past }), true);
  assert.equal(isHeld({ sendHoldReason: "closing_held", holdUntil: past }), false);
});

test("editing a draft does not un-hold journey-stopped mail", () => {
  const s = read("src/lib/services/emails.ts");
  assert.match(s, /isJourneyStoppedHold\(\(email as any\)\.sendHoldReason\)/);
});

test("release/reject/defer are frozen while the campaign is paused", () => {
  const s = read("src/lib/services/emails.ts");
  assert.ok((s.match(/كل شيء مجمّد حتى الاستئناف/g) ?? []).length >= 3);
});

test("send claim is atomic (CAS Approved/Failed to Queued)", () => {
  const s = read("src/lib/services/emails.ts");
  assert.match(s, /updateMany\(\{\s*\n\s*where: \{ id: email\.id, status: \{ in: \["Approved", "Failed"\] \} \}/);
});

test("campaign deletion refuses to orphan pending work", () => {
  // 2026-12-31 wizard: pending work is cancelled, never orphaned sendable.
  const s = read("src/lib/services/campaign-lifecycle.ts");
  assert.match(s, /status: "Cancelled"/);
  assert.match(s, /campaign_deleted/);
});

test("closings and journey due respect followupEnabled and ResearchOnly", () => {
  const s = read("src/lib/services/journey.ts");
  assert.match(s, /mode: "RestrictedAutoSend", followupEnabled: true/);
  assert.match(s, /mode: \{ not: "ResearchOnly" \}/);
});

test("MCP send respects automated controls; bulk send refuses ResearchOnly", () => {
  assert.match(read("src/lib/mcp/tools.ts"), /sendApprovedEmail\(\{ id: a\.emailId, idempotencyKey: a\.idempotencyKey, automated: true \}\)/);
  assert.match(read("src/lib/actions/emails.ts"), /campaign_research_only/);
});

test("frozen counter covers drafts and groups by campaign id", () => {
  const s = read("src/lib/services/unified-queue.ts");
  assert.match(s, /خطوة واقفة/);
  assert.match(s, /campaignId: string \| null/);
  const ui = read("src/components/outreach/unified-queue.tsx");
  assert.match(ui, /f\.campaignId \?\? f\.campaignName/);
});

test("queue count includes time-due steps so badge equals list", () => {
  const s = read("src/lib/services/unified-queue.ts");
  assert.match(s, /timeDueCount/);
  assert.match(s, /pendingKeys/);
});

test("bell follow-ups exclude paused campaigns", () => {
  const s = read("src/lib/services/notifications.ts");
  assert.ok((s.match(/campaign: \{ is: \{ status: "Active", sendingPaused: false \} \}/g) ?? []).length >= 3);
});

test("campaign banner counts all frozen work, not only due steps", () => {
  const s = read("src/lib/services/journey.ts");
  const fn = s.slice(s.indexOf("countPendingJourney"), s.indexOf("countPendingJourney") + 700);
  assert.match(fn, /status: \{ in: \["pending", "held"\] \}/);
  assert.doesNotMatch(fn, /dueAt: \{ lte/);
});
