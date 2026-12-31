import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ALL_CAMPAIGNS, isContractorsCampaignName, pickDefaultQueueCampaign, resolveQueueCampaignFilter,
} from "../src/lib/queue-default";
import { selectBulkApprovable } from "../src/lib/services/campaign-gates";
import { opportunityJourneyNextStep, mostUrgentJourneyStep } from "../src/lib/journey-next-step";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const CONTRACTORS = { id: "c1", name: "شركات المقاولات المسجلة في منصة مقاول - السعودية", status: "Active", updatedAt: "2026-12-26" };
const INSURANCE = { id: "c2", name: "التأمين", status: "Paused", updatedAt: "2026-12-26" };

// (1) Default queue filter = active contractors campaign, not all campaigns.
test("queue default picks the active contractors campaign only", () => {
  assert.ok(isContractorsCampaignName(CONTRACTORS.name));
  assert.ok(isContractorsCampaignName("Muqawil contractors"));
  assert.equal(pickDefaultQueueCampaign([INSURANCE, CONTRACTORS])?.id, "c1");
  // A paused contractors campaign is not a default; fall back to all.
  assert.equal(pickDefaultQueueCampaign([{ ...CONTRACTORS, status: "Paused" }]), null);
  assert.equal(resolveQueueCampaignFilter(undefined, [INSURANCE, CONTRACTORS]).campaignId, "c1");
  assert.equal(resolveQueueCampaignFilter(undefined, [INSURANCE, CONTRACTORS]).isDefault, true);
  assert.equal(resolveQueueCampaignFilter(undefined, [INSURANCE]).campaignId, ALL_CAMPAIGNS);
  // Explicit choices pass through untouched (all / none / a campaign).
  assert.equal(resolveQueueCampaignFilter(ALL_CAMPAIGNS, [CONTRACTORS]).campaignId, ALL_CAMPAIGNS);
  assert.equal(resolveQueueCampaignFilter(ALL_CAMPAIGNS, [CONTRACTORS]).isDefault, false);
  assert.equal(resolveQueueCampaignFilter("__none__", [CONTRACTORS]).campaignId, "__none__");
  assert.equal(resolveQueueCampaignFilter("c2", [CONTRACTORS]).campaignId, "c2");
});

test("queue page resolves the default and labels it; picker offers explicit all", () => {
  const page = read("src/app/(app)/messages/page.tsx");
  assert.match(page, /resolveQueueCampaignFilter\(explicitCampaignId, campaignOptions\)/);
  // UX pass 2026-12-29: the default is labelled once, in the picker
  // (queue-filters) — the duplicate campaign banner above it is gone.
  assert.doesNotMatch(page, /الافتراضي عند فتح الطابور/);
  const filters = read("src/app/(app)/messages/queue-filters.tsx");
  assert.match(filters, /value="__all__">كل الحملات/);
  assert.match(filters, /الافتراضي: المقاولين النشطة/);
});

// (2) Bulk approve: only generated, non-held drafts; stopped untouched.
test("bulk approve selects generated non-held drafts only", () => {
  const now = new Date("2026-12-26T12:00:00Z");
  const base = { status: "Draft", contentGenerated: true, campaignStatus: "Active", campaignMode: "ManualApproval" };
  const { selected, excluded } = selectBulkApprovable([
    { ...base, id: "ready" },
    { ...base, id: "ungenerated", contentGenerated: false },
    { ...base, id: "closing", sendHoldReason: "closing_held", holdUntil: "2027-01-05" },
    { ...base, id: "closing-legacy", isClosing: true },
    { ...base, id: "deferred", sendHoldReason: "deferred_by_owner", holdUntil: "2026-12-29" },
    { ...base, id: "stopped-insurance", campaignStatus: "Paused" },
    { ...base, id: "research", campaignMode: "ResearchOnly" },
    { ...base, id: "already", status: "Approved" },
  ] as any, now);
  assert.deepEqual(selected.map((x) => x.id), ["ready"]);
  const reasons = Object.fromEntries(excluded.map((x) => [x.id, x.reason]));
  assert.equal(reasons.ungenerated, "content_not_generated");
  assert.equal(reasons.closing, "closing_held");
  assert.equal(reasons["closing-legacy"], "closing_held");
  assert.equal(reasons.deferred, "deferred_by_owner");
  assert.equal(reasons["stopped-insurance"], "campaign_paused");
  assert.equal(reasons.research, "campaign_research_only");
});

test("bulk approve action approves via approveEmail and never sends", () => {
  const actions = read("src/lib/actions/emails.ts");
  const start = actions.indexOf("bulkApproveReadyDraftsAction");
  const body = actions.slice(start, actions.indexOf("bulkSendCampaignDraftsAction", start));
  assert.match(body, /selectBulkApprovable/);
  assert.match(body, /approveEmail\(m\.id/);
  assert.doesNotMatch(body, /sendApprovedEmail/);
  const ui = read("src/app/(app)/messages/bulk-approve.tsx");
  assert.match(ui, /اعتماد كل الجاهزة/);
  assert.match(ui, /هذا الزر يعتمد بس، ما يرسل الحين/);
  assert.match(ui, /اللي تنتظر موعدها|الواقفة/);
  const page = read("src/app/(app)/messages/page.tsx");
  assert.match(page, /tab === "decision" \|\| tab === "outgoing"\) && campaignId && bulkApproveCount/);
});

// (3) Journey next step: what + due + condition.
test("journey next step: awaiting draft, scheduled step, held closing, reply", () => {
  const now = new Date("2026-12-26T12:00:00Z");
  const awaiting = opportunityJourneyNextStep({
    status: "Qualified", now,
    emails: [{ status: "Draft", contentGenerated: true, subject: "عرض" }],
  });
  assert.equal(awaiting.kind, "awaiting-approval");
  assert.match(awaiting.timing, /القرار عندك/);
  assert.match(awaiting.action, /اعتمدها أو عدلها أو ارفضها/);

  const scheduled = opportunityJourneyNextStep({
    status: "Contacted", now,
    emails: [{ status: "Sent", contentGenerated: true }],
    scheduled: [{ dueAt: "2026-12-29T07:00:00Z", subject: "متابعة", action: "auto_send", triggeredBy: "no_reply" }],
  });
  assert.equal(scheduled.kind, "scheduled");
  assert.equal(scheduled.dueAt, "2026-12-29T07:00:00.000Z");
  assert.match(scheduled.detail, /ما ردوا على الرسالة اللي قبلها/);
  assert.match(scheduled.action, /ما عليك شيء/);

  const held = opportunityJourneyNextStep({
    status: "Contacted", now,
    emails: [{ status: "Draft", contentGenerated: true, sendHoldReason: "closing_held", holdUntil: "2027-01-05T07:00:00Z", subject: "آخر متابعة" }],
  });
  assert.equal(held.kind, "held");
  assert.equal(held.dueAt, "2027-01-05T07:00:00.000Z");
  assert.match(held.action, /بتطلع لحالها في موعدها إذا ما ردوا/);

  const replied = opportunityJourneyNextStep({
    status: "Contacted", now,
    emails: [{ status: "Received", direction: "Inbound" }],
    scheduled: [{ dueAt: "2026-12-29T07:00:00Z", subject: "متابعة", action: "auto_send" }],
  });
  assert.equal(replied.kind, "replied");
  assert.match(replied.detail, /وقفت المتابعات التلقائية/);

  // Company strip picks the decision-needed step over a future scheduled one.
  assert.equal(mostUrgentJourneyStep([scheduled, awaiting])?.kind, "awaiting-approval");
});

test("company and opportunity pages show الوضع/وش تسوي/متى, no label chips", () => {
  for (const p of ["src/app/(app)/targeting/[id]/page.tsx", "src/app/(app)/opportunities/[id]/page.tsx"]) {
    const s = read(p);
    assert.match(s, /opportunityJourneyNextStep/);
    assert.match(s, /NextStepCard/);
    assert.doesNotMatch(s, /الموعد: \{journeyStep/);
    assert.doesNotMatch(s, /الشرط: \{journeyStep/);
  }
});

// (4) Campaign settings: daily send limit vs companiesPerRun are distinct.
test("campaign settings distinguish daily send limit from companies per run", () => {
  const form = read("src/app/(app)/campaigns/campaign-form.tsx");
  assert.match(form, /عدد العملاء المحتملين في كل جولة تشغيل/);
  assert.match(form, /ليست حد إرسال/);
  const sched = read("src/app/(app)/campaigns/campaign-scheduling-fields.tsx");
  assert.match(sched, /الحد اليومي لهالحملة بس \(رسالة\/يوم\)/);
  assert.match(sched, /لا تخلطها مع/);
  assert.match(sched, /عدد العملاء المحتملين في كل جولة تشغيل/);
  const detail = read("src/app/(app)/campaigns/[id]/page.tsx");
  assert.match(detail, /"الحد اليومي لهالحملة"/);
  assert.match(detail, /"العملاء المحتملون في كل جولة بحث"/);
});

// (4) Scheduled-later cards imply no decision (owner 2026-12-26): preview
// only, explicit not-due badge, no edit/reject/approve buttons.
test("scheduled-later card: preview only, not-due label, no decision buttons", () => {
  const page = read("src/app/(app)/messages/page.tsx");
  assert.match(page, /ختامية مجدولة/);
  assert.match(page, /ما عليك شيء/);
  // Editable gate (تعديل/تأجيل/رفض) excludes scheduled-later (2026-12-29 declutter).
  assert.match(page, /const editable = !frozen && \["Draft", "Approved"\]\.includes\(e\.status\) && laneOf !== "scheduled_later"/);
  assert.match(page, /scheduledLater=\{classifyQueueLane\(e\) === "scheduled_later"\}/);
  const actions = read("src/app/(app)/messages/message-actions.tsx");
  assert.match(actions, /scheduledLater && \["Draft", "Approved"\]\.includes\(status\)/);
  // Blocked states render no competing explanation in the actions slot;
  // the card's one state sentence («ما عليك شيء الحين» above) says it.
  assert.match(actions, /if \(scheduledLater && \["Draft", "Approved"\]\.includes\(status\)\) return null;/);
});
