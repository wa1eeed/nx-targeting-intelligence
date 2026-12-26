# Journey & Sending Rules

Last updated: 2026-12-26. This document must match the implemented code
(`src/lib/services/campaign-gates.ts`, `journey.ts`, `emails.ts`,
`src/lib/actions/emails.ts`, `outreach-journey.ts`). Deferred items are
labelled deferred, never described as done.

## Rules implemented (2026-12-24)

1. **Step sequencing + 48h cooldown.** A closing (`no_reply`) journey step is
   due only after a prior journey step was actually sent and its delay elapsed
   from that `sentAt`; while an earlier step is draft/approved/queued unsent,
   the closing step is not due (`evaluateStepSequencing` in `getJourneyDue`).
   Independently, `checkEligibility` enforces a 48-hour cooldown between any
   two sends to the same company/opportunity/recipient (`cooldown_48h`).
2. **Held closing drafts.** Closing drafts are created with
   `sendHoldReason=closing_held` + `holdUntil`; the migration backfills
   existing «آخر متابعة» drafts as held. Held drafts cannot be approved or
   sent. Bulk send excludes held drafts, never auto-approves held/closing
   drafts, and sends at most one message per company per batch
   (`selectBulkBatch`).
3. **Reply / bounce / complaint / unsubscribe cancellation.** `stopJourney`
   cancels pending scheduled actions and holds pending drafts/approved
   (approved revert to Draft, `journey_stopped`). `addSuppression`
   (bounce/complaint/unsubscribe) holds all pending for the address and stops
   journeys for companies matching that address. Unsubscribe therefore stops
   the journey.
4. **Send window Asia/Riyadh.** `checkEligibility` enforces the campaign
   send window in Asia/Riyadh time (`outside_send_window`); scheduled/resume
   planning defers to the next window opening (`nextSendWindowStart`).
   Daily caps count from Riyadh midnight.
5. **Stopped campaign scheduled actions + resume.** Scheduled sends of a
   stopped/paused campaign display «محتجزة بسبب إيقاف الحملة» with no
   countdown and no run-now button. Time-trigger due steps
   (`getJourneyDue`) are only computed for Active, unpaused,
   followup-enabled campaigns — a stopped campaign contributes no due
   steps to the queue/retarget/MCP until it resumes (2026-12-25). On resume to Active,
   `rescheduleOnResume` reschedules pending actions from the resume moment,
   preserving order, distributing by daily cap inside the send window;
   actions overdue more than 7 days move to `held` /
   `human_review_overdue` for human review instead of sending. The cron
   processes at most 20 due actions per minute (no burst).
   Deferred: an interactive resume preview/confirmation screen — the resume
   plan is recorded in the operation log instead.
6. **Delivery status rank.** Delivery events never downgrade status
   (Clicked stays Clicked). `openedAt`/`clickedAt`/`bouncedAt` timestamps
   are recorded on first event.
7. **Approval checks.** Approval rejects held drafts, invalid recipient
   addresses, and suppressed addresses. Failed messages with a prior
   approval can be retried through the send path.
8. **Uniqueness guards.** Migration adds partial unique indexes on
   `(opportunityId, journeyStepId)` and pending `(opportunityId, stepId)`
   only when existing data has no duplicates, so production deploy cannot
   fail on legacy duplicates. Deferred: hard Prisma-level `@@unique`
   (partial indexes are not expressible in the Prisma schema).

9. **No exceptional send path (owner decision, 2026-12-25).** An exceptional
   owner-send bypass added in PR #18 was removed the same day at the owner's
   explicit order: sending follows platform rules only, with no flag or MCP
   parameter that bypasses send days/window, caps or spacing. It was never
   used and nothing was sent through it. Approved mail dispatches only
   inside the standing schedule.

## Current live state (2026-12-24, before this change is deployed)

- Contractors campaign «شركات المقاولات المسجلة في منصة مقاول - السعودية»:
  27 follow-up drafts approved, **not sent**; 27 closing drafts held as
  drafts (migration marks them `closing_held` on deploy). Nothing sends
  until the owner decides.
- Insurance/IBP scheduled messages: held/untouched per owner instruction
  until further notice (10 overdue + 2 upcoming at last check). This change
  does not send, cancel, or reschedule them while their campaign stays
  stopped; on any future resume they go through the reschedule/review rules
  above.
- Contractor emails: no price mentioned (owner rule). Each email carries an
  activity-matched marketing image (construction / supply / MEP / roads /
  landscaping / water / heavy equipment) and a UTM-tracked link
  (`utm_source=isales&utm_medium=email&utm_campaign=muqawil-contractors`)
  so visits/leads are attributed in the admin dashboard; the platform tracks
  open/click after sending.
- Owner deploys via Coolify; this change is not live until deployed and
  verified on the platform surface.

## Approval vs auto-send (2026-12-26)

Approval mode is a **campaign setting** (`Campaign.mode`), chosen at campaign
creation and editable any time — not a code constant. The form asks
«من يعتمد الإرسال في هذه الحملة؟»:

- **ManualApproval (اعتمادك قبل الإرسال):** every draft waits in queue tab
  «١ · يحتاج اعتمادك»; after owner approval it sends automatically inside
  the send window/daily cap (subject to the global auto-send-approved
  scheduling toggle).
- **RestrictedAutoSend (إرسال آلي مقيّد):** no per-message owner approval
  for journey `auto_send` steps; MCP approval/sending is allowed. Still
  bound by window, caps, cooldown, suppression and eligibility gates.
  First-touch drafts still wait for approval (owner or MCP) unless a journey
  step sends them.
- **ResearchOnly (بحث فقط):** discovery/qualification only, no drafts/sends.

Queue tabs are six mutually exclusive lanes (`QUEUE_LANES`): awaiting
(يحتاج اعتمادك) → ready (معتمدة، ترسل آلياً) → sent (مُرسلة), plus held
(محجوبة لموعدها), ungenerated (ناقصها محتوى) and failed (مرتدة/فاشلة).
No composite/overlapping lane; counts must never be summed across tabs
expecting a pending total.
