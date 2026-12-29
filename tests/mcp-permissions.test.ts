import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MCP_PERMISSION_DEFAULTS,
  parseMcpPermissions,
  guardedAttempts,
  blockedAttempts,
  maskToken,
  replySafety,
  retargetSelection,
} from "../src/lib/mcp-permissions";

test("defaults deny every guarded capability", () => {
  assert.deepEqual(MCP_PERMISSION_DEFAULTS, {
    allowSchedulingLimits: false,
    allowCampaignMode: false,
    allowCampaignStatus: false,
    allowJourneyRules: false,
    allowGrowthWrites: false,
  });
  assert.deepEqual(parseMcpPermissions(null), MCP_PERMISSION_DEFAULTS);
  assert.deepEqual(parseMcpPermissions({ permissions: { allowCampaignMode: true } }), {
    ...MCP_PERMISSION_DEFAULTS,
    allowCampaignMode: true,
  });
});

test("operationLimits blocked by default, allowed when owner toggles", () => {
  const attempts = guardedAttempts("update_settings", { operationLimits: { dailyEmailLimit: 50 } }, null);
  assert.deepEqual(attempts.map((a) => a.permission), ["allowSchedulingLimits"]);
  assert.equal(blockedAttempts(MCP_PERMISSION_DEFAULTS, attempts).length, 1);
  assert.deepEqual(
    blockedAttempts({ ...MCP_PERMISSION_DEFAULTS, allowSchedulingLimits: true }, attempts),
    [],
  );
});

test("MCP can never grant itself permissions (mcpSettings always blocked)", () => {
  const attempts = guardedAttempts("update_settings", { mcpSettings: { permissions: { allowCampaignMode: true } } }, null);
  const allOn = { allowSchedulingLimits: true, allowCampaignMode: true, allowCampaignStatus: true, allowJourneyRules: true, allowGrowthWrites: true };
  assert.deepEqual(blockedAttempts(allOn, attempts).map((a) => a.permission), ["self"]);
});

test("campaign create: Draft allowed, Active/auto/journey guarded", () => {
  assert.deepEqual(guardedAttempts("upsert_campaign", { name: "x", status: "Draft" }, null), []);
  assert.deepEqual(guardedAttempts("upsert_campaign", { name: "x", status: "Active" }, null).map((a) => a.permission), ["allowCampaignStatus"]);
  assert.deepEqual(guardedAttempts("upsert_campaign", { name: "x", mode: "RestrictedAutoSend" }, null).map((a) => a.permission), ["allowCampaignMode"]);
  assert.deepEqual(guardedAttempts("upsert_campaign", { name: "x", journey: { enabled: true, steps: [] } }, null).map((a) => a.permission), ["allowJourneyRules"]);
});

test("campaign update: unchanged values are not attempts, scheduling fields are", () => {
  const before = { status: "Active", mode: "ManualApproval", dailyEmailLimit: 20, sendingPaused: false, journey: { enabled: true, steps: [1] } };
  assert.deepEqual(guardedAttempts("upsert_campaign", { id: "1", status: "Active", dailyEmailLimit: 20 }, before), []);
  assert.deepEqual(guardedAttempts("upsert_campaign", { id: "1", dailyEmailLimit: 100 }, before).map((a) => a.permission), ["allowSchedulingLimits"]);
  assert.deepEqual(guardedAttempts("upsert_campaign", { id: "1", sendingPaused: true }, before).map((a) => a.permission), ["allowSchedulingLimits"]);
  assert.deepEqual(guardedAttempts("upsert_campaign", { id: "1", status: "Paused" }, before).map((a) => a.permission), ["allowCampaignStatus"]);
});

test("maskToken reveals only the last 4", () => {
  assert.equal(maskToken("abcdefghij1234"), "••••••••1234");
  assert.equal(maskToken(""), "غير مُعد");
  assert.equal(maskToken(null as unknown as string), "غير مُعد");
});

test("reply safety: stop-request and auto-reply get no reply button", () => {
  assert.equal(replySafety("requested_stop").canReply, false);
  assert.match(replySafety("requested_stop").warning ?? "", /نوقف نرسل له/);
  assert.equal(replySafety("auto_reply").canReply, false);
  assert.equal(replySafety("interested").canReply, true);
  assert.equal(replySafety("other").canReply, true);
});

test("retarget selection excludes recent-contact and journey-due", () => {
  const items = [
    { id: "a", group: "recent" as const },
    { id: "b", group: "cold" as const },
    { id: "c", group: "due" as const },
    { id: "d", group: "warn" as const },
  ];
  const sel = retargetSelection(items, new Set(["c"]));
  assert.deepEqual(sel.included.map((x) => x.id), ["b", "d"]);
  assert.equal(sel.excludedRecent, 1);
  assert.equal(sel.excludedJourneyDue, 1);
});


test("growth writes need allowGrowthWrites; growth reads are free", () => {
  const attempts = guardedAttempts("apply_ab_winner", {}, null);
  assert.deepEqual(attempts.map((a) => a.permission), ["allowGrowthWrites"]);
  assert.equal(blockedAttempts(MCP_PERMISSION_DEFAULTS, attempts).length, 1);
  assert.deepEqual(guardedAttempts("get_ab_results_by_step", {}, null), []);
  assert.deepEqual(guardedAttempts("list_trigger_rules", {}, null), []);
});
