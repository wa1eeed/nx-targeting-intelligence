# Journey & Sending Rules

Last updated: 2026-12-26 (full automation: auto-closing + stop/restart semantics). This document must match the implemented code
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
   countdown and no run-now button on their campaign/opportunity pages.
   They never appear in the unified (execution) queue or its badge count
   (owner screenshot 2026-12-26: paused insurance steps showed a planned
   «الأحد 09:00» as if sending): frozen work has no send date until
   resume, and resume reschedules from the resume moment, so any planned
   time computed while paused would be false. Approved messages and
   temporary-failure retries of a paused campaign are excluded the same
   way. A «مجمّدة» counter above the queue opens the frozen rows grouped
   by campaign with no dates and no actions. The send engine independently
   refuses paused campaigns at send
   time (`campaign_paused`), so nothing sends while stopped. Time-trigger due steps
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
«من يقرر إن الرسالة تطلع؟»:

- **ManualApproval (أنا أعتمد كل رسالة):** every draft waits in queue tab
  «١ · يحتاج اعتمادك»; after owner approval it sends automatically inside
  the send window/daily cap (subject to the global auto-send-approved
  scheduling toggle).
- **RestrictedAutoSend (الذكاء الاصطناعي يعتمد ويرسل):** no per-message owner approval
  for journey `auto_send` steps; MCP approval/sending is allowed. Still
  bound by window, caps, cooldown, suppression and eligibility gates.
  First-touch drafts still wait for approval (owner or MCP) unless a journey
  step sends them.
- **ResearchOnly (بحث بس، بدون رسائل):** discovery/qualification only, no drafts/sends.

Queue tabs are seven mutually exclusive lanes (`QUEUE_LANES`): awaiting
(يحتاج اعتمادك) → ready (معتمدة، بتطلع لحالها) → sent (طلعت), plus
scheduled_later (مجدولة لاحقاً), held (واقفة — تحتاج قرارك),
ungenerated (ناقصها محتوى) and failed (ما وصلت).
No composite/overlapping lane; counts must never be summed across tabs
expecting a pending total.

Approved daily-cap overflow (owner design 2026-12-31): an approved,
generated, unheld message that cannot leave today only because the daily
cap is full — or the ready queue ahead of it fills today's remaining
capacity — stays **Approved in the ready lane**, never reverted to Draft
into «يحتاج اعتمادك» (that is how 36 AI-approved messages misread as
needing the owner on 2026-12-30). Card tag by due state
(`approvedOverflowState` in campaign-gates): carried over from a previous
Riyadh day and inside today's capacity → «فائض أمس، مجدولة اليوم»;
cap full / beyond remaining capacity → «فائض حد اليوم، بتطلع بكرة»,
each with the scheduled window (e.g. مجدولة بكرة 07:00–15:00).
Rescheduling is automatic: original `approvedAt` is kept, the dispatcher
sends oldest approved first (`dispatchApprovedQueue`, approvedAt asc —
overflow before new messages), and the date-based daily-cap guard resets
with the Riyadh day. No owner action, no re-approval, no manual hold.
The ready lane shows one split line (بتطلع اليوم / فائض لبكرة) under the
tab count — not a second counter. In a RestrictedAutoSend campaign the
awaiting tab is labelled «جاهزة للاعتماد الآلي» and its drafts are
excluded from nav/live-status «يحتاج قرارك» counts; ManualApproval keeps
«يحتاج اعتمادك».

## Queue default, bulk approve, journey next step (2026-12-26)

- **Queue default filter:** `/messages` with no `?campaignId=` resolves to
  the Active contractors campaign (`resolveQueueCampaignFilter` in
  `src/lib/queue-default.ts`, name match مقاول/Muqawil/contractor, most
  recently updated when several). «كل الحملات» is explicit `__all__`;
  `__none__` unchanged; the campaigns overview is unfiltered. No active
  contractors campaign → all campaigns (never an empty guessed filter).
- **Bulk approve ready drafts:** `bulkApproveReadyDraftsAction` approves
  only generated, non-held drafts in the current filter
  (`selectBulkApprovable`): held reasons (closing/deferred/journey-stopped/
  overdue-review/future hold), legacy closing drafts, ungenerated drafts,
  and stopped or ResearchOnly campaign drafts are excluded with reasons —
  insurance/stopped campaigns are untouched even under `__all__`. Each
  approval runs `approveEmail` (suppression/address/stop gates). The
  action sends nothing; approved mail dispatches under the standing
  schedule only. Cap 500 per click, remainder reported.
- **Journey next step:** company/opportunity pages derive one next step
  from actual emails + pending journey actions
  (`opportunityJourneyNextStep`), shown with due moment («الموعد») and
  trigger/block condition («الشرط»). Display only; no behaviour change.
- **Limit labels:** campaign daily limit is «رسالة/يوم» (enforced);
  `companiesPerRun` is «شركات البحث في كل جولة تشغيل» (research
  instruction, not a send cap). Labels only; values/semantics unchanged.

## Closings in «مجدولة لاحقاً» (owner, 2026-12-26)

Why closings alone appeared early: the other journey steps are created only
when their trigger falls due (open/click event, or no-open after N days), so
no draft exists before its moment. The contractors closings were pre-written
together with their follow-ups (27 + 27) before the follow-ups sent, and the
2026-12-24 migration marked those «آخر متابعة» drafts `closing_held` with no
`holdUntil` — not because a campaign was stopped. A closing step fired by the
engine itself is different: sequencing waits `afterDays` from the prior sent
step first, so it is created already due.

Now: a closing (or owner-deferred draft) whose due date is still ahead sits
in the «مجدولة لاحقاً» lane, ordered by due date, card showing «تستحق <date> ·
عندها ترسل آلياً إن لم يرد العميل», with no release/approve action. The
migration `20261226193000_closing_due_date` stamps unstamped closings with
due = latest prior sent message + 7 days. (Superseded same day by full
automation below: once due, the closing auto-sends in RestrictedAutoSend.)
Engine-fired closings are due already, removing a previous double
`afterDays` wait.

## Full automation + stop/restart semantics (owner, 2026-12-26)

Owner: «ابغى كل شي مؤتمت بشكل آلي» and «بمجرد ايقاف الحملة تقف كل ما
يتعلق بها واعادة تشغيل الحملة يعيد كل ما يتعلق بها من لحظة اعادة التشغيل».

- **Closing auto-sends at due.** A due closing (`closing_held`,
  `holdUntil <= now`) in an Active `RestrictedAutoSend` campaign is
  system-approved and sent by the minute worker (`dispatchDueClosings`)
  with no owner approval, provided the journey is still active and there is
  no reply, bounce/complaint, suppression or outreach stop
  (`isClosingAutoDispatchEligible`). Window/days/caps/spacing/cooldown
  still apply at send time; a blocked attempt reverts to held-due for the
  next tick. Engine-fired closing steps likewise auto-send even if the
  step was configured `queue`. `ManualApproval` campaigns keep the owner
  decision lane. Contractors closings due ~2027-01-02 therefore send
  themselves inside the 07:00–15:00 window if no reply.
- **Stop stops everything.** Pausing/archiving a campaign stops: sending,
  approval, new drafts (journey drafts included — the former journey
  exemption is removed), content generation/editing, company/opportunity
  search-add, research/follow-up task creation, pending-task offering and
  claiming, journey due-step computation, and open/click step preparation.
  Open/click/reply TRACKING of already-sent mail still records
  (measurement only); it prepares nothing while stopped. The separate
  `sendingPaused` switch stops sending and journey preparation while
  leaving the campaign Active.
- **Restart resumes from the restart moment.** On a full resume transition
  `rescheduleOnResume` reschedules every pending action from the resume
  moment preserving original order and spacing intervals under the daily
  cap/send window — however long the pause, nothing is diverted to human
  review (the former >7-day review diversion is removed). Event steps
  (opened/clicked) that landed while stopped are re-derived from the
  recorded opens/clicks and scheduled from the resume moment. Due closings
  then dispatch under the standing schedule. Insurance stays Paused and
  untouched until the owner resumes it.
- **Scheduled-later cards show no decision buttons** (owner, 2026-12-26):
  a not-yet-due closing card offers preview only, badge reads
  «مجدولة لاحقاً · ليست مستحقة الآن · تستحق <date> · لا إجراء منك الآن».
  Edit/reject/defer/approve buttons are hidden there so the card never
  implies a decision is needed now; recent first-message drafts live in
  «١ · يحتاج اعتمادك», never in «مجدولة لاحقاً».
