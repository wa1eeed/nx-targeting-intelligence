# UX Waves — tracking (from isales-ux-deep-review-2026-12-24)

Owner approved all waves; light default, real NX logo file, Tajawal, 44px
fields with label above, AA, RTL. Deferred items are documented as deferred,
never as done.

| Wave | Scope | Status |
|---|---|---|
| 0 | Truth fixes | **Done — PR #5, merge `4b34c1d`** |
| 1 | Messages-queue decision-lane pilot | **Done in this PR — owner visual verdict pending** (required before Wave 7 generalization) |
| 2 | «وش يصير الآن؟» live status panel + scheduling settings/inheritance | **Done — PR #7, merge `b079422`** |
| 3 | Unified queue (timed/approved/failed), one scheduled home, URL tabs | **Done in this PR** |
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

## Wave 2 — done
- «وش يصير الآن؟» live panel on Settings, campaign detail, and Followups:
  plain Arabic state sentence per scenario, next message + planned time,
  sent today vs daily cap, sent last hour vs hourly cap, window open/closed
  + flip time (Asia/Riyadh), counts scheduled/held/needs-decision/approved/
  draft, last scheduler heartbeat (throttled OperationLog row written by the
  minute worker), blocker + fix button, next 5 in order with defer reasons.
- Complete scheduling settings (Settings → «الجدولة والإرسال الآلي»): master
  auto-send switch, timezone Asia/Riyadh (fixed, labelled), send days
  (default Sun–Thu), window 09–17, global/campaign daily caps (20/20),
  hourly caps (5/5), automated spacing 3m, cooldown 48h, auto-dispatch of
  approved (since-gated so a pre-existing backlog never bursts), retry 3 with
  doubling backoff from 15m, journey caps 4 messages/90 days, overdue-review
  7d, stopped=held+tracking continues, resume reschedules from resume moment
  (now spacing/day-aware), reply/auto-reply/requested-stop/bounce/complaint/
  unsubscribe behaviour (fixed ones labelled «ثابت», auto-reply configurable),
  optional health auto-stop (5%/0.3%, sample 20, default OFF), bulk batch 20 /
  approved-only default / one-per-company / preview by name. Send-time
  equation displayed in Settings and campaign settings.
- Campaign inheritance: `Campaign.schedulingOverrides` JSON (migration
  backfills non-default legacy limit/window as custom, defaults become
  inherit). Campaign form shows «يرث العام: X / مخصص» per field with the
  effective value; campaign page shows effective values + source. Legacy
  columns mirror effective values; MCP legacy writes translate to overrides.
- Enforcement: eligibility checks days/window/effective daily+hourly caps/
  cooldown at send time for every send; master switch + spacing gate
  automated paths (journey auto-send, worker dispatch, bulk, retries) while
  manual owner sends stay possible; journey caps stop step firing; bulk
  honours batch/approved-only/one-per-company; temporary provider failures
  schedule bounded retries. Instruction-only values (companies per run,
  research depth, min qualification) are now labelled as Claude instructions,
  not programmatic limits.
- Tests: `tests/scheduling.test.ts` pure logic (defaults, legacy cap,
  inheritance, days/window, equation, caps, retry, since-gate, journey caps,
  health stop, bulk rules, status sentences). Campaign-gates tests still pass.

## Wave 2 — deferred (explicitly not done)
- Resume preview / unified queue / URL tabs — done in Wave 3 below.
- MCP permission limits on changing scheduling values (Wave 5).

## Wave 3 — done
- Unified queue (`/followups?tab=queue`, the ONE home for scheduled work):
  scheduled journey steps + due time steps + approved messages + temporary
  failures awaiting retry are one ordered list — held (>7d) decision steps
  first, then planned-time order from the send-time equation, each row with
  kind, action (auto/review/manual), planned time (Riyadh), and Arabic defer
  reason. Row actions: run now, defer a day, cancel (confirmed), release
  held step back to the queue, send/retry approved now (manual path still
  respects window/caps/cooldown/suppression). Worker dispatch (Wave 2)
  already sends approved/retries through the same gates.
- Duplicate scheduled home removed: messages `?view=scheduled` redirects to
  the unified queue; the messages tab now links there with its count.
  Campaign/opportunity/company-scoped scheduled previews remain as context
  on their own pages (not a second global home).
- Resume preview screen before confirming resume — campaign list toggle,
  campaign detail toggle, and the paused banner all open a preview first:
  rescheduled count + first→last planned times + first 10 assignments,
  overdue-to-review count + companies, approved/draft/template fate, held
  steps staying for decision. Confirm runs the unified resume (status or
  sending switch). Edit-form/MCP resume still reschedules safely without a
  preview (no UI surface there) — documented, not hidden.
- URL tabs with counts: followups (queue/retarget/schedule), insights
  (performance/funnel/revenue), campaign (performance/messages/settings).
  Only the active panel renders. Legacy deep links land on the right tab:
  `/schedule`→`?tab=schedule`, `/retarget`→`?tab=retarget`,
  `/funnel`→`insights?tab=funnel`, `/analytics`→`?tab=performance`,
  `insights?tab=revenue` works, `followups?tab=automation`→queue.
- Tests: unified ordering + resume summary pure tests added (33 total pass).

## Wave 3 — deferred (explicitly not done)
- Threads merge/delete (conversations surface) — Wave 6 page completion.
- Resume preview on edit-form/MCP paths (no confirm surface; rescheduling
  itself is unified and safe since Wave 0).
