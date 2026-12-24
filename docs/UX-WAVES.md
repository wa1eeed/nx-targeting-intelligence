# UX Waves — tracking (from isales-ux-deep-review-2026-12-24)

Owner approved all waves; light default, real NX logo file, Tajawal, 44px
fields with label above, AA, RTL. Deferred items are documented as deferred,
never as done.

| Wave | Scope | Status |
|---|---|---|
| 0 | Truth fixes | **Done — PR #5, merge `4b34c1d`** |
| 1 | Messages-queue decision-lane pilot | **Done in this PR — owner visual verdict pending** (required before Wave 7 generalization) |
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

## Wave 1 — done (pilot, awaiting owner visual verdict)
- Decision lanes in the messages queue (تنتظر اعتمادك / جاهزة للإرسال /
  محجوبة—قرارك / غير مولّدة / فاشلة-مرتدة / مُرسلة) with counts from the
  same query as the rows; lane in the URL; legacy `?status=` links map
  truthfully. Hold precedence: held is never «جاهزة».
- Compact rows with a body snippet; editor, reject (confirm, audit),
  defer-3-days, and hold-release all in the queue row. Approve/send
  buttons only appear when the engine would accept them; blocked states
  show the Arabic reason. Failed lane has retry.
- Bulk send now previews first: included companies (≤20) and excluded
  counts with Arabic reasons, replacing the blind `confirm()`.
- Light theme is the default (dark remains a toggle, resolvedTheme-fixed);
  real NX logo file (`public/nx-logo.png`, copied as-is, never redrawn) in
  sidebar/topbar/mobile nav/login/404/unsubscribe + favicon; invented
  Radar brand mark and `icon.svg` removed.
- 44px primitives (Button/Input/Select) and 44px targets/labelled fields
  across queue, sidebar (now sticky), topbar, and login; muted text
  darkened for AA on light surfaces.

## Wave 1 — deferred (explicitly not done)
- Owner visual verdict on the pilot — pending; Wave 7 generalization
  (remaining surfaces' 44px/AA/labels/tabs/loading-error/mobile) waits for it.
- Scheduled-sends home unification and threads merge/delete (Wave 3).
- JourneyAction held decision list (Wave 3 unified queue).
