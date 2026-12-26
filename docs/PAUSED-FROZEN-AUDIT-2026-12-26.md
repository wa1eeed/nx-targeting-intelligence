# Paused/frozen deep audit — 2026-12-26

Owner screenshot: paused insurance steps topped the unified queue with
«الموعد الفعلي الأحد 09:00». They would NOT have sent (engine skips paused
campaigns; send-time eligibility refuses `campaign_paused`), but the planned
date was invented. Owner approved: hide paused from the actual queue, frozen
counter opens them, resume reschedules from the restart moment. Then ordered
a deep audit of all campaign/platform scenarios — three scopes: A surfaces,
B state matrix, C counters/labels/dates.

## Matrix (after fixes)

| State | Queue/counters | Approve | Send | Draft create |
|---|---|---|---|---|
| Active, unpaused | live | yes | per mode | yes |
| Active + sendingPaused | frozen counter only | no | no | yes (preparation) |
| Paused/Archived/Draft | frozen counter only | no | no | no (stopped) |
| ResearchOnly | excluded from due/journey | no | no | no |
| No campaign (orphan) | live only if truly unlinked; opportunity drafts inherit its campaign | draft-only | approved-only, CAS claim | inherits campaign |
| followupEnabled=false | existing closings do not auto-send | — | closing dispatch blocked | first drafts yes |

## Fixed in this change
See CHANGELOG 2026-12-26 deep audit entry: bell/nav/dashboard/retarget/
schedule/contacts/next-step/messages/MCP/live-status/banner leaks; frozen
counter completeness + grouping; badge=list; query-level filtering;
re-approve, orphaning, deletion-orphan, expiring journey_stopped holds,
ResearchOnly, followupEnabled closings, frozen release/reject/defer, MCP
automated controls, test-send gate, atomic send claim, dispatch
head-of-line + retry stamp destruction.

## Deferred (documented, NOT done)
- Resume rescheduling covers pending journey actions; approved messages,
  due closings and retries keep their dates and dispatch under
  caps/spacing/window after resume (bounded, never a burst past limits).
  Time-trigger steps become due after resume and are created under the same
  bounds. Full re-staggering of every work type is deferred.
- «مُرسلة»/reply-count label definitions differ by surface (windows named
  where shown); unifying every definition is deferred.
- Bare created/updated dates outside message cards (lists, timeline) are
  not all labelled yet; message cards are fully labelled.
- MCP inventory reads (email history, opportunities, campaign details)
  return frozen records as inventory without a frozen annotation.
- Concurrency: step creation is check-then-create (no unique index);
  send path is now CAS-claimed.
