# UX Waves — tracking (from isales-ux-deep-review-2026-12-24)

Owner approved all waves; light default, real NX logo file, Tajawal, 44px
fields with label above, AA, RTL. Deferred items are documented as deferred,
never as done.

| Wave | Scope | Status |
|---|---|---|
| 0 | Truth fixes | **Done in this PR** (see below) |
| 1 | Messages-queue decision-lane pilot: lanes, compact rows, editor/reject/defer, failed filter, hold precedence, bulk preview, light default, real logo, 44px primitives for queue/sidebar/topbar/login | Next PR; owner visual verdict required before generalizing (Wave 7) |
| 2 | «وش يصير الآن؟» live status panel + scheduling settings/inheritance | Deferred |
| 3 | Unified queue (timed/approved/failed), one scheduled home, URL tabs | Deferred |
| 4 | Platform-wide metric/status truth layer, recoverable task failures, unified search | Deferred |
| 5 | MCP permissions, masked/rotated token, health panel, confirm/flash everywhere, stop-request reply suppression, retarget confirm | Deferred |
| 6 | Landing publish gate/SEO, social scheduled/failed, inbox done/reclassify, company next step, campaign readiness, public 404/titles | Deferred |
| 7 | Generalize 44px/AA/labels/tabs/loading-error/mobile parity after Wave 1 verdict | Deferred — blocked on owner visual verdict |

## Wave 0 — done
- Closing holds expire into a decision item instead of staying held forever;
  `closing_held`/`human_review_overdue` are owner-releasable from the queue
  (release returns the message to Draft, never sends). `journey_stopped`
  is deliberately not releasable (reply/bounce/complaint/unsubscribe).
- Held count + Arabic hold reasons in the queue; hold badge wins over
  «جاهزة للإرسال»; raw English reason codes no longer reach the UI.
- `followupEnabled` enforced in the journey engine (event triggers, due
  computation, manual/cron step execution), not just displayed.
- Unified resume: status toggle, edit form, MCP upsert, and switching
  `sendingPaused` off all run the same resume rescheduling, and only on a
  full unblock (Active + switch off).
- Scheduler/window copy corrected: internal journey worker runs every
  minute 24/7; the send window is enforced (Asia/Riyadh), not "preferred".
- Explicit global daily limit `0` stays `0` (= sending off) instead of
  silently resetting to 20.
- Metric truth: dashboard «ردّ ← اجتماع» (was falsely «ردّ ← فوز») plus
  اجتماع←عرض and عرض←فوز; win rates labelled by denominator
  («من كل الفرص» vs «من المحسومة»); qualified labelled by definition;
  campaign run-path qualified count is the qualified stage, not all
  opportunities; contacted/replied include Meeting/Quote everywhere.
- Opportunity board has all nine status columns (Meeting/Quote/OnHold no
  longer shown as «جديدة»); opportunity edit form offers Meeting/Quote.

## Wave 0 — deferred (explicitly not done)
- JourneyAction `held` (>7d overdue) decision list UI — Wave 1/3 queue work.
- Resume preview screen before confirming (Wave 3).
- Full metric dictionary / every card link reproducing its number (Wave 4).
