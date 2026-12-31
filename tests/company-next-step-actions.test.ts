import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { opportunityJourneyNextStep } from "../src/lib/journey-next-step";
import { companyNextStep } from "../src/lib/company-next-step";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const now = new Date("2026-12-31T01:00:00Z");
// Owner-banned surface jargon (2026-12-31): internal labels, not human words.
const JARGON = /التهدئة|الشرط:|الموعد:|محفّز|مسار منتهٍ|الكرة في ملعبك|أُرسل لها/;
const TANWEEN = /[\u064B-\u064D]/;

function assertHuman(step: { title: string; detail: string; action: string; timing: string }) {
  for (const text of [step.title, step.detail, step.action, step.timing]) {
    assert.ok(text.trim().length > 0, "every line says something");
    assert.doesNotMatch(text, JARGON);
    assert.doesNotMatch(text, TANWEEN);
  }
}

test("awaiting reply: plain situation, do-not-send action, last sent shown", () => {
  const s = opportunityJourneyNextStep({
    status: "Contacted", now,
    emails: [{ status: "Delivered", contentGenerated: true, sentAt: "2026-12-30T05:00:00Z" }],
  });
  assert.equal(s.kind, "awaiting-reply");
  assert.equal(s.title, "ننتظر رد العميل المحتمل");
  assert.match(s.detail, /انرسلت لهم رسالة وما جاء رد للحين، وما فيه خطوة مجدولة بعدها/);
  assert.match(s.action, /لا ترسل لهم شي جديد الحين/);
  assert.match(s.action, /ردود العملاء/);
  assert.equal(s.lastSentAt, "2026-12-30T05:00:00.000Z");
  assert.match(s.timing, /ما فيه خطوة مجدولة/);
  assertHuman(s);
});

test("every next-step state speaks وش الوضع / وش تسوي / متى in human words", () => {
  const states = [
    opportunityJourneyNextStep({ status: "Contacted", now, outreachStoppedAt: "2026-12-30T00:00:00Z" }),
    opportunityJourneyNextStep({ status: "Won", now }),
    opportunityJourneyNextStep({ status: "Lost", now }),
    opportunityJourneyNextStep({ status: "Meeting", now }),
    opportunityJourneyNextStep({ status: "Quote", now }),
    opportunityJourneyNextStep({ status: "Replied", now }),
    opportunityJourneyNextStep({ status: "Contacted", now, campaignFrozen: true }),
    opportunityJourneyNextStep({ status: "OnHold", now }),
    opportunityJourneyNextStep({ status: "Qualified", now, emails: [{ status: "Draft", contentGenerated: true, subject: "عرض" }] }),
    opportunityJourneyNextStep({ status: "Qualified", now, emails: [{ status: "Draft", contentGenerated: false }] }),
    opportunityJourneyNextStep({ status: "Qualified", now, emails: [{ status: "Approved", contentGenerated: true }] }),
    opportunityJourneyNextStep({
      status: "Contacted", now,
      emails: [{ status: "Sent", contentGenerated: true, sentAt: "2026-12-28T05:00:00Z" }],
      scheduled: [{ dueAt: "2027-01-03T05:00:00Z", subject: "متابعة", action: "auto_send", triggeredBy: "no_reply" }],
    }),
    opportunityJourneyNextStep({
      status: "Contacted", now,
      emails: [{ status: "Draft", contentGenerated: true, sendHoldReason: "closing_held", holdUntil: "2027-01-05T05:00:00Z", subject: "آخر متابعة" }],
    }),
    opportunityJourneyNextStep({ status: "Contacted", now, followupAt: "2026-12-30T05:00:00Z" }),
    opportunityJourneyNextStep({ status: "Qualified", now }),
    opportunityJourneyNextStep({ status: "SomethingElse", now }),
  ];
  for (const s of states) assertHuman(s);
  // No-action states say so explicitly instead of implying owner work.
  for (const kind of ["approved-ready", "scheduled", "held", "frozen", "closed"]) {
    assert.match(states.find((s) => s.kind === kind)!.action, /ما عليك شيء/);
  }
});

test("bounced, complained and unsubscribed are address decisions, not waiting", () => {
  const bounced = opportunityJourneyNextStep({
    status: "Contacted", now,
    emails: [
      { status: "Delivered", sentAt: "2026-12-28T05:00:00Z" },
      { status: "Bounced", sentAt: "2026-12-30T05:00:00Z" },
    ],
  });
  assert.equal(bounced.kind, "bounced");
  assert.match(bounced.title, /ما وصلت/);
  assert.match(bounced.action, /لا تراسل هالعنوان مرة ثانية/);
  assertHuman(bounced);

  // A later successful send clears the bounced state.
  const recovered = opportunityJourneyNextStep({
    status: "Contacted", now,
    emails: [
      { status: "Bounced", sentAt: "2026-12-28T05:00:00Z" },
      { status: "Delivered", sentAt: "2026-12-30T05:00:00Z" },
    ],
  });
  assert.equal(recovered.kind, "awaiting-reply");

  const unsub = opportunityJourneyNextStep({
    status: "Contacted", now,
    emails: [{ status: "Draft", contentGenerated: true, sendHoldReason: "journey_stopped_unsubscribed" }],
  });
  assert.equal(unsub.kind, "suppressed");
  assert.match(unsub.title, /ألغى الاشتراك/);
  assertHuman(unsub);

  const complained = opportunityJourneyNextStep({
    status: "Contacted", now,
    emails: [{ status: "Complained", sentAt: "2026-12-30T05:00:00Z" }],
  });
  assert.equal(complained.kind, "suppressed");
  assert.match(complained.action, /لا تراسل هالعنوان/);
});

test("company fallback states use the same human pattern", () => {
  const base = { hasEmail: true, opportunities: [] as any[], now };
  const states = [
    companyNextStep({ ...base, archived: true }),
    companyNextStep({ ...base, outreachStoppedAt: "2026-12-30T00:00:00Z" }),
    companyNextStep({ ...base, hasEmail: false }),
    companyNextStep({ ...base, opportunities: [{ status: "Contacted" }] }),
    companyNextStep({ ...base, opportunities: [{ status: "Qualified" }] }),
    companyNextStep({ ...base }),
    companyNextStep({ ...base, opportunities: [{ status: "Lost" }] }),
  ];
  for (const s of states) assertHuman(s);
  assert.equal(states[3].title, "ننتظر رد العميل المحتمل");
});

test("company and opportunity pages render the shared situation card, no label chips", () => {
  for (const p of ["src/app/(app)/targeting/[id]/page.tsx", "src/app/(app)/opportunities/[id]/page.tsx"]) {
    const s = read(p);
    assert.match(s, /NextStepCard/);
    assert.doesNotMatch(s, /الموعد: \{journeyStep/);
    assert.doesNotMatch(s, /الشرط: \{journeyStep/);
    assert.doesNotMatch(s, /الخطوة التالية:|الخطوة الجاية:/);
  }
  const card = read("src/components/outreach/next-step-card.tsx");
  assert.match(card, /الوضع الحين:/);
  assert.match(card, /وش تسوي:/);
  assert.match(card, /متى:/);
  assert.match(card, /آخر رسالة طلعت:/);
  assert.match(card, /formatFullTimestamp/);
  // Email button hides when the situation says do not send.
  const company = read("src/app/(app)/targeting/[id]/page.tsx");
  assert.match(company, /sendIsNext/);
  assert.doesNotMatch(company, /راسِل بريد/);
});

test("log-a-call is a real filled button, helper text outside it", () => {
  const s = read("src/components/outreach/company-summary.tsx");
  assert.doesNotMatch(s, /سجّل مكالمة صارت/);
  assert.doesNotMatch(s, /<details/);
  assert.match(s, /variant="secondary"[^>]*aria-expanded=\{callFormOpen\}/);
  assert.match(s, /<Phone className="size-4" aria-hidden \/>سجّل مكالمة/);
  assert.match(s, /كلمتهم؟ احفظ وش صار/);
  assert.match(s, /callFormOpen \? \(/);
  // Human zeros-row labels.
  assert.match(s, /"رسائل طلعت"/);
  assert.match(s, /"انفتحت"/);
  assert.match(s, /"انضغطت"/);
  assert.doesNotMatch(s, /رسائل مرسلة|مهام قنوات/);
});

test("action affordance: buttons look and focus like buttons platform-wide", () => {
  const button = read("src/components/ui/button.tsx");
  assert.match(button, /cursor-pointer/);
  assert.match(button, /focus-visible:ring-2/);
  const collapsible = read("src/components/ui/collapsible-card.tsx");
  assert.match(collapsible, /min-h-11/);
  assert.match(collapsible, /focus-visible:ring-2/);
  assert.match(collapsible, /ChevronDown/);
  const board = read("src/app/(app)/opportunities/board/board-client.tsx");
  assert.match(board, /bg-secondary px-3 text-xs font-bold[^>]*>حدّث الخطوة الجاية والموعد/);
  const landing = read("src/app/(app)/landing-pages/page.tsx");
  assert.match(landing, /bg-primary px-3\.5 text-sm font-bold text-primary-foreground[^>]*><Plus[^>]*\/>صفحة عرض جديدة/);
});
