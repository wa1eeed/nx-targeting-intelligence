import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  classifyQueueLane, classifyMessageTab, queueLaneWhere, isLegacyClosing,
  isClosingAutoDispatchEligible, type QueueLane,
} from "../src/lib/services/campaign-gates";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const now = new Date("2026-12-31T00:00:00Z");
const future = new Date("2027-01-02T15:38:00Z");
const past = new Date("2026-12-30T00:00:00Z");

// Live shape 2026-12-31: 26 mq-final closings, holdUntil 2027-01-02,
// sendHoldReason NULL (legacy, flag never stamped).
const legacy = {
  status: "Draft", contentGenerated: true, sendHoldReason: null,
  holdUntil: future, journeyStepId: "mq-final",
};

test("legacy mq-final closing with future holdUntil is scheduled, not held/decision", () => {
  assert.equal(isLegacyClosing(legacy), true);
  assert.equal(classifyQueueLane(legacy, now), "scheduled_later");
  assert.equal(classifyMessageTab(legacy, "RestrictedAutoSend", now), "outgoing");
  const where = JSON.stringify(queueLaneWhere("scheduled_later", now));
  assert.match(where, /endsWith/);
  assert.match(where, /-final/);
});

test("genuine held shapes stay held", () => {
  // Future hold, no closing signal: still a decision item.
  assert.equal(classifyQueueLane({ ...legacy, journeyStepId: "mq-no-open" }, now), "held");
  assert.equal(classifyQueueLane({ ...legacy, journeyStepId: null }, now), "held");
  // Journey stopped closing never becomes scheduled.
  assert.equal(classifyQueueLane({ ...legacy, sendHoldReason: "journey_stopped_replied" }, now), "held");
  assert.equal(classifyQueueLane({ ...legacy, sendHoldReason: "human_review_overdue" }, now), "held");
  // Stamped closing unchanged.
  assert.equal(classifyQueueLane({ ...legacy, sendHoldReason: "closing_held" }, now), "scheduled_later");
});

test("due legacy closing is auto-dispatch eligible subject to other gates", () => {
  const base = {
    status: "Draft", contentGenerated: true, sendHoldReason: null,
    holdUntil: past, journeyStepId: "mq-final",
    campaignStatus: "Active", campaignSendingPaused: false,
    campaignMode: "RestrictedAutoSend", journeyStatus: "active", now,
  };
  assert.equal(isClosingAutoDispatchEligible(base), true);
  assert.equal(isClosingAutoDispatchEligible({ ...base, hasInbound: true }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...base, suppressed: true }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...base, campaignMode: "ManualApproval" }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...base, journeyStepId: "mq-no-open" }), false);
  assert.equal(isClosingAutoDispatchEligible({ ...base, holdUntil: future }), false);
  const journey = read("src/lib/services/journey.ts");
  assert.match(journey, /sendHoldReason: null, journeyStepId: \{ endsWith: "-final" \}/);
});

test("card copy: scheduled closing never says unrecorded reason / release-or-approve", () => {
  const page = read("src/app/(app)/messages/page.tsx");
  assert.match(page, /ختامية مجدولة/);
  assert.match(page, /laneOf === "scheduled_later"/);
});

import { formatDate, formatDateTime, formatDateTimeFull, formatFullTimestamp } from "../src/lib/utils";
const strip = (s: string) => s.replace(/[\u2066\u2069]/g, "");

test("full numeric timestamp everywhere, DD/MM/YYYY 12-hour with seconds, Riyadh", () => {
  // 2027-01-02 18:39:00 Riyadh = 15:39Z
  assert.equal(strip(formatDateTime("2027-01-02T15:39:00Z")), "02/01/2027, 06:39:00 PM");
  assert.equal(strip(formatFullTimestamp("2026-12-30T23:52:35Z")), "31/12/2026, 02:52:35 AM");
  // en locale: MM/DD/YYYY, same time
  assert.equal(strip(formatFullTimestamp("2027-01-02T15:39:00Z", "en")), "01/02/2027, 06:39:00 PM");
  // Midnight and noon edges (Riyadh)
  assert.match(strip(formatDateTime("2026-12-31T21:00:00Z")), /12:00:00 AM/);
  assert.match(strip(formatDateTime("2026-12-31T09:00:00Z")), /12:00:00 PM/);
  // Bidi LTR isolate wraps the whole stamp; no Arabic/English names.
  assert.ok(formatDateTime("2027-01-02T15:39:00Z").startsWith("\u2066"));
  assert.ok(formatDateTime("2027-01-02T15:39:00Z").endsWith("\u2069"));
  assert.doesNotMatch(formatDateTime("2027-01-02T15:39:00Z"), /[\u0600-\u06FF]|Jan|السبت|يناير/);
  // Pure date field: numeric date only.
  assert.equal(strip(formatDate("2027-01-02T15:39:00Z")), "02/01/2027");
  assert.equal(strip(formatDate("2027-01-02T15:39:00Z", "en")), "01/02/2027");
  assert.equal(strip(formatDateTimeFull("2027-01-02T15:39:00Z")), "02/01/2027, 06:39:00 PM");
  assert.equal(formatDateTime(null), "—");
});

test("no English/24h date remnants in shared formatter surfaces", () => {
  const utils = read("src/lib/utils.ts");
  assert.doesNotMatch(utils, /en-GB|AR_MONTHS|AR_WEEKDAYS/);
  for (const f of [
    "src/app/(app)/messages/page.tsx",
    "src/components/ui/email-pipeline.tsx",
    "src/components/outreach/unified-queue.tsx",
    "src/components/outreach/live-status-panel.tsx",
  ]) assert.doesNotMatch(read(f), /en-GB|hour12: false/, f);
});
