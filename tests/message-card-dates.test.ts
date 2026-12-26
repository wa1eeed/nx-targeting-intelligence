import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { messageDateRows } from "../src/lib/message-card-dates";

const NOW = new Date("2026-12-26T19:45:00.000Z"); // 22:45 Riyadh

test("sent card leads with labeled send date, creation named separately", () => {
  // Owner screenshot: draft created 8 days earlier, sent today 18:38 Riyadh.
  const rows = messageDateRows(
    {
      status: "Delivered",
      createdAt: "2026-12-18T15:38:00.000Z",
      approvedAt: "2026-12-26T15:30:00.000Z",
      sentAt: "2026-12-26T15:38:00.000Z",
      deliveryEvents: [{ type: "email.delivered", at: "2026-12-26T15:38:30.000Z" }],
    },
    NOW,
  );
  assert.equal(rows[0].key, "sent");
  assert.equal(rows[0].label, "أُرسلت");
  assert.equal(rows[0].primary, true);
  assert.match(rows[0].relative, /ساعة|ساعات/);
  const created = rows.find((r) => r.key === "created");
  assert.equal(created?.label, "أُنشئت المسودة");
  assert.match(created?.relative ?? "", /أيام|يوم/);
  assert.deepEqual(rows.map((r) => r.key), ["sent", "created", "approved", "delivered"]);
});

test("draft card leads with creation; future closing leads with due date", () => {
  const draft = messageDateRows({ status: "Draft", createdAt: "2026-12-26T10:00:00.000Z" }, NOW);
  assert.equal(draft[0].key, "created");
  assert.equal(draft[0].primary, true);

  const closing = messageDateRows(
    {
      status: "Draft",
      createdAt: "2026-12-24T10:00:00.000Z",
      holdUntil: "2027-01-02T04:00:00.000Z",
      sendHoldReason: "closing_held",
    },
    NOW,
  );
  assert.equal(closing[0].key, "due");
  assert.equal(closing[0].label, "تستحق الإرسال");
  assert.match(closing[0].relative, /أيام|يوم|أسبوع/);
});

test("opened/clicked/bounced fall back to delivery events; invalid dates skipped", () => {
  const rows = messageDateRows(
    {
      status: "Clicked",
      createdAt: "2026-12-20T10:00:00.000Z",
      sentAt: "2026-12-20T11:00:00.000Z",
      openedAt: "not-a-date",
      deliveryEvents: [
        { type: "email.opened", at: "2026-12-20T12:00:00.000Z" },
        { type: "email.opened", at: "2026-12-21T12:00:00.000Z" },
        { type: "email.clicked", at: "2026-12-20T12:05:00.000Z" },
      ],
    },
    NOW,
  );
  assert.equal(rows.find((r) => r.key === "opened")?.at.toISOString(), "2026-12-20T12:00:00.000Z");
  assert.equal(rows.find((r) => r.key === "clicked")?.label, "نُقرت أول مرة");
});

test("no bare unlabeled date remains on message cards", () => {
  const queue = readFileSync("src/app/(app)/messages/page.tsx", "utf8");
  const journey = readFileSync("src/components/outreach/email-journey-panel.tsx", "utf8");
  assert.ok(!queue.includes("<Timestamp value={e.createdAt}"), "queue card must not show bare creation date");
  assert.ok(!journey.includes("e.sentAt || e.createdAt"), "journey card must not conflate sent/created");
  assert.ok(queue.includes("<MessageDates email={e}"), "queue card uses labeled dates");
  assert.ok(journey.includes("<MessageDates email={e}"), "journey card uses labeled dates");
});

import { journeyPositionFor } from "../src/lib/message-journey-position";

const STEPS = [
  { id: "click", name: "متابعة النقر", trigger: { on: "clicked" } },
  { id: "open", name: "متابعة الفتح", trigger: { on: "opened" } },
  { id: "noopen", name: "متابعة عدم الفتح", trigger: { on: "no_open", afterDays: 3 } },
  { id: "close", name: "الختامية", trigger: { on: "no_reply", afterDays: 7 } },
];
const sib = (id: string, status: string, extra: any = {}) => ({
  id, status, subject: id, journeyStepId: null, sendHoldReason: null,
  sentAt: status === "Draft" ? null : "2026-12-26T15:38:00.000Z",
  createdAt: "2026-12-18T10:00:00.000Z", ...extra,
});

test("journey position: sent follow-up is 2 of 3, closing remains", () => {
  const first = sib("first", "Opened", { sentAt: "2026-12-19T07:00:00.000Z" });
  const follow = sib("follow", "Delivered", { subject: "متابعة" });
  const closing = sib("closing", "Draft", { subject: "آخر متابعة منا", sendHoldReason: "closing_held" });
  const pos = journeyPositionFor({
    email: { ...follow, opportunityId: "opp1" },
    siblings: [first, follow, closing], steps: STEPS, journeyEnabled: true,
  });
  assert.equal(pos.kind, "followup");
  assert.equal(pos.position, 2);
  assert.equal(pos.total, 3);
  assert.equal(pos.sentCount, 2);
  assert.deepEqual(pos.remaining, ["رسالة ختامية"]);
});

test("journey position: new first draft counts branch slot + closing as remaining", () => {
  const first = sib("first", "Draft");
  const pos = journeyPositionFor({
    email: { ...first, opportunityId: "opp2" },
    siblings: [first], steps: STEPS, journeyEnabled: true,
  });
  assert.equal(pos.kind, "first");
  assert.equal(pos.position, 1);
  assert.equal(pos.total, 3); // first + one follow-up branch slot + closing
  assert.equal(pos.remaining.length, 2);
});

test("journey position: closing is last; stopped journey has no remaining", () => {
  const first = sib("first", "Opened", { sentAt: "2026-12-19T07:00:00.000Z" });
  const closing = sib("closing", "Draft", { subject: "آخر متابعة", sendHoldReason: "closing_held" });
  const pos = journeyPositionFor({
    email: { ...closing, opportunityId: "opp3" },
    siblings: [first, closing], steps: STEPS, journeyEnabled: true,
  });
  assert.equal(pos.kind, "closing");
  assert.equal(pos.position, 2);
  assert.deepEqual(pos.remaining, []);
  const stopped = journeyPositionFor({
    email: { ...first, opportunityId: "opp3" },
    siblings: [first, closing], steps: STEPS, journeyEnabled: true, journeyStopped: true,
  });
  assert.deepEqual(stopped.remaining, []);
  assert.equal(stopped.journeyStopped, true);
});
