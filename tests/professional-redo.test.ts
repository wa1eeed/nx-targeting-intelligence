import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  classifyQueueLane, queueLaneWhere, SENT_LANE_STATUSES, DISPATCHED_STATUSES,
  type QueueLane,
} from "../src/lib/services/campaign-gates";
import { ACTIVE_CAMPAIGNS } from "../src/lib/queue-default";
import {
  parseActivityImageRegistry, approveActivityImage, removeActivityImage,
} from "../src/lib/activity-images";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const now = new Date("2026-12-26T15:00:00Z");
const future = new Date(now.getTime() + 86400000);
const past = new Date(now.getTime() - 86400000);

/** Tiny evaluator for the Prisma-shaped fragments queueLaneWhere returns,
 *  so laneWhere and classifyQueueLane are proven to agree on real rows —
 *  not by matching source text. */
function matches(where: any, row: any): boolean {
  for (const [k, v] of Object.entries<any>(where)) {
    if (k === "AND") { if (!v.every((w: any) => matches(w, row))) return false; continue; }
    if (k === "OR") { if (!v.some((w: any) => matches(w, row))) return false; continue; }
    if (k === "NOT") { if (matches(v, row)) return false; continue; }
    const cell = row[k];
    if (v && typeof v === "object" && !(v instanceof Date)) {
      if ("in" in v && !v.in.includes(cell)) return false;
      if ("gt" in v && !(cell && new Date(cell) > v.gt)) return false;
      if ("not" in v && cell === v.not) return false;
    } else if (cell !== v) return false;
  }
  return true;
}

const ROWS: Array<Record<string, unknown>> = [];
for (const status of ["Draft", "Approved", "Queued", "Sent", "Delivered", "Opened", "Clicked", "Failed", "Bounced", "Complained"])
  for (const contentGenerated of [true, false])
    for (const sendHoldReason of [null, "closing_held", "deferred_by_owner", "journey_stopped", "human_review_overdue"])
      for (const holdUntil of [null, future, past])
        ROWS.push({ status, contentGenerated, sendHoldReason, holdUntil });

test("queueLaneWhere and classifyQueueLane agree on every row shape", () => {
  const lanes: QueueLane[] = ["ready", "awaiting", "ungenerated", "scheduled_later", "held", "failed", "sent"];
  for (const row of ROWS) {
    const classified = classifyQueueLane(row as any, now);
    const matched = lanes.filter((l) => matches(queueLaneWhere(l, now), row));
    assert.deepEqual(matched, [classified], `row ${JSON.stringify(row)} -> ${classified}, where matched ${matched}`);
  }
});

test("one sent vocabulary: lane includes Queued, dispatched excludes it", () => {
  assert.ok((SENT_LANE_STATUSES as readonly string[]).includes("Queued"));
  assert.ok(!(DISPATCHED_STATUSES as readonly string[]).includes("Queued"));
  assert.ok((DISPATCHED_STATUSES as readonly string[]).includes("Bounced"));
  const stats = read("src/lib/services/stats.ts");
  assert.match(stats, /SENT_LANE_STATUSES/);
  assert.match(stats, /queueLaneWhere\("awaiting"\)/);
  assert.doesNotMatch(stats, /OR: \[\{ status: "Approved" \}/);
});

test("settings scope is active campaigns and its link lands on that scope", () => {
  assert.equal(ACTIVE_CAMPAIGNS, "__active__");
  const live = read("src/lib/services/live-status.ts");
  assert.match(live, /campaign: \{ is: \{ status: "Active", sendingPaused: false \} \}/);
  assert.match(live, /queueLaneWhere\("scheduled_later", now\)/);
  assert.match(live, /scheduledLaterUnstamped/);
  const panel = read("src/components/outreach/live-status-panel.tsx");
  assert.match(panel, /campaignId=\$\{campaignId \?\? "__active__"\}/);
  assert.match(panel, /scopeLabel/);
  const page = read("src/app/(app)/messages/page.tsx");
  assert.match(page, /ACTIVE_CAMPAIGNS/);
  assert.match(page, /queueLaneWhere\(lane, now\)/);
  assert.doesNotMatch(page, /function laneWhere[\s\S]{0,200}heldOr/);
});

test("settings tabs: complete APG pattern, scroll preserved, hash is state", () => {
  const shell = read("src/app/(app)/settings/settings-shell.tsx");
  for (const needle of [
    'role="tablist"', 'role="tabpanel"', "aria-controls", "aria-labelledby",
    "tabIndex={on ? 0 : -1}", "ArrowLeft", "ArrowRight", "Home", "End",
    "pendingStripTop", "scrollTabIntoStrip", "preventScroll: true",
  ]) assert.ok(shell.includes(needle), needle);
  assert.doesNotMatch(shell, /scrollTo\(\{ top: 0/);
  assert.doesNotMatch(shell, /aria-current=\{on \? "page"/);
  const page = read("src/app/(app)/settings/page.tsx");
  assert.match(page, /data-section=\{id\}/);
  assert.doesNotMatch(page, /<section id=\{id\}/);
});

test("activity image registry: approved-only, tagged, https, deduped", () => {
  const parsed = parseActivityImageRegistry([
    { url: "https://cdn.example/a.webp", activity: "إنشاءات", caption: "A" },
    { url: "http://cdn.example/b.webp", activity: "طرق" },
    { url: "https://cdn.example/c.webp", activity: "" },
    { url: "https://cdn.example/a.webp", activity: "طرق" },
    "junk",
  ]);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].activity, "إنشاءات");
  const approved = approveActivityImage(parsed, {
    url: "https://cdn.example/d.webp", activity: "إدارة مرافق", approvedBy: "owner", now,
  });
  assert.equal(approved.length, 2);
  assert.equal(approved[0].approvedAt, now.toISOString());
  assert.equal(removeActivityImage(approved, "https://cdn.example/d.webp").length, 1);
  assert.match(read("src/lib/mcp/tools.ts"), /list_activity_images/);
});

test("guide read gate is per campaign with instruction fingerprint", () => {
  const guide = read("src/lib/services/message-guide.ts");
  assert.match(guide, /guideReadByCampaign/);
  assert.match(guide, /checkGuideRead\(campaignId\?: string\)/);
  assert.match(guide, /campaignHash/);
  const tools = read("src/lib/mcp/tools.ts");
  assert.match(tools, /checkGuideRead\(a\.campaignId\)/);
  assert.match(tools, /recordGuideRead\(g\.version, a\.campaignId, g\.campaignHash\)/);
});

test("outreach surfaces share one door strip", () => {
  for (const p of ["src/app/(app)/messages/page.tsx", "src/app/(app)/followups/page.tsx", "src/app/(app)/inbox/page.tsx"])
    assert.match(read(p), /OutreachTabs/, p);
});

test("global style: focus, scroll padding, Arabic word wrap, forced colors", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /scroll-padding-top: 8\.5rem/);
  assert.match(css, /outline: 3px solid hsl\(var\(--ring\)\)/);
  assert.match(css, /forced-colors: active/);
  assert.match(css, /overflow-wrap: break-word/);
  assert.doesNotMatch(css, /p, span, a, button, label, td, th \{ overflow-wrap: anywhere/);
  assert.match(css, /\[data-settings-shell\] \{ overflow-anchor: none/);
});

test("audit follow-up: scheduled-later never inflates held/needs-decision; caps count dispatched", () => {
  const live = read("src/lib/services/live-status.ts");
  assert.match(live, /queueLaneWhere\("held", now\)/);
  assert.doesNotMatch(live, /canReleaseHold/);
  assert.match(live, /scheduledLaterUnstampedCount/);
  assert.match(live, /ليست إرسالاً آلياً مضموناً/);
  assert.match(live, /مسودة لمراجعتك، ليست إرسالاً مباشراً/);
  const emails = read("src/lib/services/emails.ts");
  assert.match(emails, /DISPATCHED_STATUSES/);
  const tools = read("src/lib/mcp/tools.ts");
  assert.match(tools, /campaign_not_found/);
  assert.equal((tools.match(/checkLandingGuideRead\(\)/g) || []).length >= 3, true);
});
