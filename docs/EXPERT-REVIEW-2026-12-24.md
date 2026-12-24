# iSales expert review — 2026-12-24 (NX Engineering Core)

Owner instruction: every Core expert works by specialty on what iSales needs
(UX, design, everything) — **except cybersecurity, explicitly deferred by
the owner («بإستثناء الامن السيبراني نشوفه بعدين»)**. Suppression-list /
compliance logic in the campaign gates stays; that is product compliance,
not a cybersecurity review. Experts are roles executed by the MCP executor
(Muse NX), recorded as tasks in Core; they are not independent models.

Scope of this PR: campaign gates + low-risk fixes only. Everything else is a
proposal for owner verdict, pilot-first. No visual success is claimed.

Live evidence base (2026-12-24 inspection): queue 78 awaiting = 77 template
drafts not generated, no analysis attached + 1 approved whose recipient is
suppressed (unsubscribe); counters inconsistent (badge 77 / filter 78 / tab
= page count); 1 active, 2 stopped, 1 archived campaign; follow-ups page
listed scheduled items for a stopped campaign under «ما سيرسله المحرك
تالياً»; MCP settings say «جاهز» with no last-use/error; sending health
336 sent, 90.2% delivery, 25.3% open, 7.4% bounce, 0% complaints,
suppression list 28; generation depends on Claude runs, backlog silent.

## Fixed now (this PR)

- **Send gate**: `EmailMessage.contentGenerated` flag + `sendHoldReason`;
  ungenerated template content can never be approved or sent, even after
  resume; held sends record reason + audit (`email.send_gate`).
- **Stop gate**: stopped (Paused/Archived) campaign rejects draft creation,
  draft edit/generation, approval, company search-add, new opportunities,
  and task queueing — in the service layer, so UI and MCP share it, with a
  clear Arabic `campaign_stopped` error.
- **Follow-up engine**: open/click trigger path (`evaluateEventTrigger`)
  previously executed/scheduled steps without the pause check that
  `runJourneyStep` already had — now skips stopped campaigns;
  `getJourneyDue` and `getScheduledJourneyActions` no longer surface
  stopped-campaign work as "what the engine sends next".
- **Resume gate**: bulk send excludes templates (counted as
  `content_not_generated` held); stop/resume audited with resume-queue
  composition (`campaign.status` operation log).
- **Migration** `20261224160000_campaign_gates`: backfills existing
  placeholder drafts as not generated; voids approval of ungenerated mail.

## Expert-by-expert findings

### technical-lead — High
Gates were scattered (eligibility in emails, pause check in journey,
banner promise in UI) with one path missing the check. Now one pure module
`src/lib/services/campaign-gates.ts` is the decision layer; services enforce.
Next: route `isCampaignSendingPaused` through the same module to kill drift.

### product-manager — High
The queue mixes three different jobs (generate, approve, send) in one list
with one counter; owner cannot see "77 need generation" as a job. Proposal:
queue lanes by next action (بانتظار التوليد / بانتظار الاعتماد / جاهزة
للإرسال / محجوبة وسببها) with one trusted counter per lane. Pilot on
messages page, owner verdict before generalizing.

### software-architect — Medium
Placeholder state was implicit in body text written by an external agent —
fragile. Explicit flag + write-time resolution is the fix; long term, draft
lifecycle (template → generated → approved) deserves its own status enum
instead of boolean + status. Proposal only; boolean is the low-risk step.

### backend-engineer — High
Fixed: gates in services (emails/companies/opportunities/tasks/journey/
campaigns). Remaining: `updateOpportunity` on a stopped campaign still
allows edits (deliberate — status bookkeeping), and company enrichment
without campaignId is unrestricted (deliberate — directory hygiene).
`countSentToday` uses server-local midnight; sending window is display-only
— enforce window in eligibility or label it clearly. Proposal.

### frontend-engineer — Medium
Counters: badge/filter/tab derive from different queries
(`messages/page.tsx` pendingCount vs page length). Proposal: single
`getQueueCounts()` service feeding badge, tabs, and filters; tab shows
total, never page count. Low-risk, next PR.

### documentation-engineer — Medium
README/docs describe approval-gated sending but not template state or stop
semantics. This file + CHANGELOG entry added; next: docs/EMAIL.md gate
section and cowork playbook note that placeholder drafts must pass
`contentGenerated=false`.

### qa-engineer — High
Repo had no test runner. Added `tests/campaign-gates.test.ts` (node:test via
tsx, 5 tests: stop, placeholder, send, resume). Next: service-level tests
with a disposable Postgres (draft into stopped campaign, follow-up skip,
suppressed resume) in CI; typecheck/build in CI so gates cannot regress.

### code-reviewer — Medium
`executeStep` creates drafts via `createEmailDraft(..., "system" as any)` —
source typing bypass; journey draft with empty body now resolves
contentGenerated=false, so empty-body steps queue for review instead of
auto-sending blank mail (desired, note behavior change). Review bulk-send
CAP interaction with daily limit after resume.

### devops-engineer — Medium
Deploy is one Coolify step; migration runs via `start:prod`
(`prisma migrate deploy`). No CI in repo: add GitHub Actions
(typecheck + tests + build) so a broken gate never reaches Coolify.
Health endpoint exists; add queue-backlog age to it or a daily digest.

### mcp-architect — High
Settings «جاهز» only proves a token exists, not that Claude connected
(`settings/page.tsx` badge from `env.mcpToken`). Proposal: record last
successful MCP call + last error in OperationLog/settings and show both;
per-provider named tokens (Claude vs NXA) for audit/revocation instead of
one shared URL token. Token-in-URL handling itself: cybersecurity scope,
deferred by owner.

### enterprise-ux — High
Silent backlog is the core UX failure: 77 drafts waited with no signal.
Proposal: dashboard "needs attention" card — drafts awaiting generation
with age, approved-but-suppressed count, stopped campaigns with pending
follow-ups — each linking to the filtered queue. One number, one action.

### ui-ux-designer — Medium
Apply owner field standard on queue/campaign/settings forms: 44px uniform
fields, label above every field, soft thin borders, moderate radius, light
background, NX-blue focus ring, RTL-correct select arrow. Light surfaces,
NX blue accent only. Pilot: messages queue filters first, owner visual
verdict, then generalize. Proposal only in this PR.

### motion-designer — Low
Queue state changes (held → generated → approved → sent) are invisible
transitions. Proposal: subtle status-chip transition + held-reason reveal,
reduced-motion safe; no decorative motion on operational screens.

### design-system-engineer — Medium
Status/reason vocabulary is ad hoc Arabic strings per screen. Proposal:
shared `GateReason` chip component (content_not_generated / suppressed /
campaign_paused / daily_limit) with one label+color mapping used by queue,
campaign, follow-ups, and audit views.

### design-reviewer — Medium
Follow-ups «ما سيرسله المحرك تالياً» contradicted the stopped banner —
fixed at data layer; visual review still needed on followups/campaign/
settings screens after deploy (owner verdict; no success claimed here).

### creative-director — Low
iSales screens read as admin tables; the product story (discover → draft →
approve → send → learn) is not visible. Proposal: campaign page header as
a live pipeline strip with counts per stage, in NX identity, pilot-first.

### cybersecurity-engineer — DEFERRED
Explicitly deferred by owner decision 2026-12-24 («نشوفه بعدين»). No task,
no review in this cycle. Product-compliance gates (suppression, unsubscribe,
approval) remain in scope and were strengthened above.

## Proposed next (owner verdict, in order)

1. Queue lanes + single trusted counters (product/frontend/enterprise-ux).
2. MCP last-use/last-error + named provider tokens (mcp-architect).
3. CI: typecheck + gate tests + build (qa/devops).
4. Field-standard pilot on messages filters (ui-ux/design-system).
5. Bounce-rate hygiene: 7.4% is critical-threshold territory — verify
   addresses before queueing, auto-suppress hard bounces already exists;
   add pre-send verification step in discovery (backend/product).
