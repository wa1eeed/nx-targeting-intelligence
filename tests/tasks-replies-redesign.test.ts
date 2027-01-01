import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groupActivity } from "../src/lib/activity-feed";
import { SORTS } from "../src/app/(app)/tasks/queue-triage";

const read = (p: string) => readFileSync(p, "utf8");

test("tasks default newest first", () => {
  assert.equal(SORTS[0].key, "newest");
  assert.match(read("src/app/(app)/tasks/page.tsx"), /: "newest"/);
});

test("heartbeats collapse to one health line, events grouped with counts", () => {
  const ops = [
    { id: "1", tool: "scheduler.heartbeat", summary: "نبضة المجدول الداخلي", status: "ok", createdAt: new Date() },
    { id: "2", tool: "scheduler.heartbeat", summary: "نبضة المجدول الداخلي", status: "ok", createdAt: new Date() },
    { id: "3", tool: "journey.auto_send", summary: "أُرسلت رسالة", status: "ok", createdAt: new Date() },
    { id: "4", tool: "ui.approve_email", summary: "اعتماد رسالة", status: "ok", createdAt: new Date() },
  ];
  const g = groupActivity(ops as any);
  assert.equal(g.heartbeat?.count, 2);
  assert.equal(g.entries.length, 2);
  assert.ok(!g.entries.some((e) => e.label.includes("نبضة")));
});

test("replies open as cards list, detail behind click with back link", () => {
  const s = read("src/app/(app)/inbox/page.tsx");
  assert.match(s, /data-reply-list-card/);
  assert.match(s, /رجوع لقائمة الردود/);
  assert.match(s, /getInboxItem\(searchParams\.reply\)/);
});
