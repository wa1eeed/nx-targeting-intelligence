# Journey & Sending Rules

Last updated: 2026-12-25. This document must match the implemented code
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

9. **Exceptional owner send (2026-12-25).** `sendApprovedEmail` accepts an
   explicit `exceptionalOwnerSend` flag (MCP `send_approved_email` exposes
   it) for an owner-authorized, per-message dispatch outside the schedule.
   It bypasses only send days/window, hourly caps, automated spacing and
   the master auto-send switch
   (`EXCEPTIONAL_OWNER_SEND_BYPASSED_REASONS`); approved/generated,
   campaign active/not paused, suppression, outreach stop, contact
   eligibility, daily caps, cooldown, holds and de-dup still block.
   Journey/bulk/automated dispatch never sets it, scheduling settings are
   unchanged, and every exceptional attempt is audit-logged as
   `email.exceptional_owner_send`. See [EMAIL.md](EMAIL.md).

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
