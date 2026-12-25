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
| 4 | Platform-wide metric/status truth layer, recoverable task failures, unified search | **Done — PR #9, merge `32872d0`** |
| 5 | MCP permissions, masked/rotated token, health panel, confirm/flash everywhere, stop-request reply suppression, retarget confirm | **Done in this PR** |
| 6 | Landing publish gate/SEO, social scheduled/failed, inbox done/reclassify, company next step, campaign readiness, public 404/titles | **Done in this PR** |
| 7 | Generalize 44px/AA/labels/tabs/loading-error/mobile parity after Wave 1 verdict | **Done in this PR** — owner «fix everything» approval (2026-12-24) waived the Wave 1 visual-verdict gate for generalization; owner visual verdict on the deployed result is still the acceptance check |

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

## Wave 4 — done
- One metric/status definition layer (`src/lib/metrics.ts`, pure + tested):
  all nine opportunity statuses, cumulative funnel stages, qualified-active
  vs qualified-plus, win-rate denominators (all vs decided), pipeline/
  weighted/revenue definitions, slice labels, task queue health, search
  scope. Stats/campaign/briefing funnels and labels now read from it.
- Metric dictionary in the UI (dashboard, opportunities, insights funnel +
  revenue): every headline number defined with scope/denominator and a link
  that reproduces it. Card links fixed to reproducing filters
  (`?stage=qualifiedActive|open|decided|…`, `?awaiting=1`, `?followupDue=1`,
  `/campaigns?status=Active`, `/targeting?discovered=today`, sent lane,
  inbox for replies, tasks pending lane). Dashboard attention no longer
  calls all-time replies «بانتظار المعالجة»; trend (14d) and cumulative
  conversion (all-time) are labelled apart; funnel bars link per stage and
  show 0 width at zero; revenue labelled contract value, not collected cash;
  weighted value is an ordering index, not a forecast.
- True counts or honest labels: opportunity cards (awaiting/followup-due/
  open pipeline) are whole-table counts, not page rows; board «عرض 100 من
  N»; campaign opportunities/companies «عرض X من N» + run log «آخر N»;
  company emails/timeline «آخر 50 من N» with true totals; schedule KPIs are
  true totals; threads «آخر 300 من N»; suppression list «آخر 50 من N»;
  exact money numbers instead of rounded `k` on board/analytics/opportunities.
- Won/lost capture from every path: board drag, board «نقل إلى» select
  (touch/keyboard), quick-status ladder (now all nine incl. OnHold), edit
  form (value + reason fields, error keeps dialog open), archive renamed
  «إغلاق كخاسرة» with reason dialog, record-deal requires value, and the
  service layer (`assertOutcomeCapture`) rejects Won without deal value /
  Lost without a listed reason for UI **and MCP** (`dealValueSar` added to
  upsert/update opportunity tools). Board moves roll back on failure.
- Tasks: true per-status counts, lanes in the URL (pending/running/failed/
  done/all, default pending), failed lane with retry (back to Pending,
  error cleared, audited + flash), stuck-Running recovery (expired claim),
  queue health panel (counts, oldest pending wait, stuck count), lane lists
  labelled «عرض 50 من N», operations «آخر 30», retry/recover on task detail.
- Unified search: one service (`services/search.ts`) behind ⌘K and /search
  with the same groups — companies, opportunities, campaigns, messages,
  landing pages, social posts, tasks, settings sections. Honest scope text
  (no message bodies/attachments); failure state is distinct from no
  results in both surfaces; ⌘K links to the full /search page.
- Tests: `tests/metrics.test.ts` (7 new; 40 total pass).

## Wave 4 — deferred (explicitly not done)
- Conversations (threads) merge/delete and inbox done/reclassify — Wave 6.
- Search inside message bodies/attachments — out of stated scope.

## Wave 5 — done
- **MCP permission guard** (`src/lib/mcp-permissions.ts`, enforced server-side
  in `runTool` before any handler runs): by default MCP cannot change
  scheduling limits (global `operationLimits` + campaign daily limit/window/
  sending-pause/followup toggle), campaign mode, campaign status, or journey
  rules. Creating a Draft campaign stays allowed; unchanged values are not
  attempts. Owner toggles each permission in Settings ← ربط Claude; blocked
  and allowed guarded changes are audit-logged (`mcp.guard`), and the last 10
  guard events show in Settings. MCP can never write `mcpSettings` — it
  cannot grant itself permissions.
- **Token hygiene**: connector URL/token render masked (last 4 only) with
  explicit show/copy 44px controls, rotation guidance, and last MCP activity.
  Note: the full value still reaches the authenticated owner page payload —
  masking is display/operational, not removal from the page source.
- **Readiness/health panel** (Settings ← الإعداد): 11 real checks — DB query,
  Resend domains API, sending-domain verification, From-domain verification,
  webhook secret + last webhook operation, last event, last real inbound,
  scheduler heartbeat age, MCP token + last activity, R2 HeadBucket, TikTok
  connection — each ok/missing/failed with detail, «وش تسوي؟» action, fix
  link, and the actual checked-at time. Inbound is verified from the last
  real inbound message plus manual test guidance; the panel does not send a
  test email itself.
- **Health auto-stop**: already wired into eligibility since Wave 2 (default
  OFF, unchanged). Wave 5 adds an owner alert when it is actively stopping
  sends (bounce/complaint/sample, link to scheduling settings).
- **ConfirmAction + flash**: social post delete, TikTok disconnect, guide
  section/rule delete and version restore, landing publish/unpublish/delete,
  bulk archive/restore (count + «في هذه الصفحة» scope), retarget launch,
  and opportunity suspend all confirm first with consequences; saves and
  destructive actions flash (campaigns, companies, settings, guides,
  landing, social).
- **Retarget launch**: confirm shows included count and exclusions —
  recent-contact (<3 days) and journey-due are excluded in the UI selection
  and again server-side in `retargetAllViaClaudeAction`; the flash reports
  how many were excluded.
- **Suspend undo**: parked (OnHold) opportunities show «إلغاء التعليق» on
  their page; unparking returns them to Contacted with the journey active.
- **Inbox reply safety**: stop-request and auto-reply cards have no reply
  button, only a warning. Creating a draft (incl. inbox replies) flashes
  with a «فتح المسودة» link to the awaiting lane filtered to the recipient.
- Tests: `tests/mcp-permissions.test.ts` (8 new; 48 total pass).

## Wave 5 — deferred (explicitly not done)
- In-platform token rotation button — rotation is still a manual env/Coolify
  change + connector URL update (guidance in Settings).
- Automatic inbound test send from the health panel — manual test only.
- Wave 6/7 scopes unchanged (see table).

## Wave 6 — done
- **Landing**: publish gate enforced in the service (UI + MCP) — starter
  template placeholder copy, the template's fixed WhatsApp number, or empty
  content block publishing with Arabic blockers shown on the card and in the
  confirm dialog. Copy public link + copy Claude request (carries page id,
  slug, campaign id), search + status filter, created/published/updated
  dates, SEO editor (title/description/OG image), duplicate-as-draft,
  thumbnail (OG image or first HTML image), views + captured leads +
  conversion %. Public page: absolute title (no internal «NX Targeting»
  template), canonical + OG/Twitter, public Arabic 404 + error boundary,
  view counting deduped per visitor (6h cookie) with bot-UA guard, and a
  lead-capture form (honeypot, validation, same-contact-per-day dedupe)
  storing `LandingLead` and notifying in-platform (operation log, landing
  admin list, notification bell). No outbound email from the public form.
- **Social**: scheduled/failed tabs with true counts; future-scheduled posts
  are «مجدولة» with their time and a cancel-schedule action, never «جاهزة»
  with publish-now (double-publish guard also server-side and in the cron
  due-query: externalId must be null). Failed posts show `failureReason`
  with retry-to-ready. Editor labels state only TikTok publishes from the
  platform (others draft/manual); manual «نشرته يدوياً» confirms and says it
  publishes nothing. Privacy defaults to private (SELF_ONLY), never public.
  Confirmations and actions are 44px.
- **Inbox**: done/open state (`_doneAt` in raw JSON, counts + filter),
  owner reclassification (label only), search across subject/body/sender/
  company. Threads merged into the inbox: `/messages/threads` redirects to
  `/inbox`, the messages header links to the inbox; no message data deleted.
- **Company**: one next-step strip by state (archived/stopped warning,
  replied, follow-up due, add-email, first draft, create opportunity) owning
  the email/WhatsApp actions — duplicates removed from hero and channels
  card. Missing email is an «أضف بريداً» CTA (hero, strip, messages tab).
  Inbound rows show the sender (not toEmail), a body preview, and a
  «معالجة في الوارد» action.
- **Campaign**: readiness checklist (live in the form, server-enforced on
  activation; draft always saves), «حفظ كمسودة / حفظ وتفعيل / حفظ دون تغيير
  الحالة», window/limit/qualification validation, one qualification default
  (50) everywhere, briefing filtered by campaign (`Briefing.campaignId`,
  MCP `publish_briefing` accepts it; global briefings stay on the
  dashboard), exact money instead of rounded `k`, contacts slice labelled
  «عرض X من N», empty Claude-brief fields shown as missing, resume already
  in the paused banner (Wave 3).
- **Settings**: templates editor + lessons viewer/editor (search, add,
  edit, delete; saved explicitly) in a new «القوالب والدروس» section.
- **Shell/public**: sticky sidebar (Wave 1) kept; one `NAV_ITEMS` source for
  sidebar/bottom-nav/command palette (labels cannot drift; palette now
  includes landing pages — search groups were completed in Wave 4); dead
  `mobile-nav.tsx` removed; logout confirms; login/unsubscribe forced light
  with the real NX logo, show-password toggle, `role=alert` errors, deep
  link preserved with its full query through login; unsubscribe states its
  scope (marketing only), offers undo via the same signed link, and gives a
  contact path on invalid links; non-destructive confirm button.
- Migration `20261224190000_wave6_pages` (additive: LandingLead, ogImage,
  failureReason, Briefing.campaignId). Tests: `tests/wave6.test.ts`
  (11 new; 59 total pass).

## Wave 6 — deferred (explicitly not done)
- Owner email notification for new landing leads — in-platform notification
  only (bell/admin/log); no outbound email is sent from the public form.
- Landing lead → company/opportunity auto-creation — leads are stored and
  listed; converting one is still a manual owner decision.

## Wave 7 — done (generalize the standard)
Owner approval note: the Wave 1 pilot visual-verdict gate for
generalization was waived by the owner's «fix everything» approval
(2026-12-24, light default + real NX logo + generalizing the standard all
approved). The owner's visual verdict on the deployed Waves 6–7 result
remains the acceptance check — nothing here claims it.
- **Primitives first**: `Field` auto-generates and injects an id so every
  label is programmatically linked (`htmlFor`) across all 156 usages;
  Button/Input/Select were already 44px (Wave 1) and remaining h-7/h-8/h-9
  overrides on inputs/selects/buttons were removed/raised to 44px
  (journey/guide editors, contacts search, targeting row actions, task
  actions, company hero actions, scheduled-sends, pagination numbers +
  prev/next with `aria-current`); checkbox/radio label rows are 44px via
  CSS; settings-shell pills and toaster close/link are 44px.
- **AA small text**: all `text-[10px]`/`text-[11px]` (307 occurrences)
  raised to 12px; `text-muted-foreground/40–70` opacity removed;
  emerald/amber/sky-600 small-text shades replaced with 700/800 (light) /
  300 (dark) — contrast-verified ≥4.5:1 in `tests/wave7.test.ts`, including
  proof the old amber-600 failed.
- **Semantic tabs**: `TabsLite` is a real tablist (role=tab/tabpanel,
  aria-selected/controls, roving tabindex, RTL arrow keys, 44px, only the
  active panel in the DOM). URL tabs (Wave 3) and social/inbox filter links
  carry `aria-current`.
- **Loading/error per route**: every (app) segment (campaigns, targeting,
  opportunities, board, messages, inbox, social, landing-pages, followups,
  insights, tasks, settings, search + detail routes) has its own
  `loading.tsx`/`error.tsx` from shared `RouteLoading`/`RouteError`
  (Arabic, retry, role=status/alert); public landing/login/unsubscribe
  error boundaries added in Wave 6.
- **Mobile parity**: tables already scroll-x with mobile card fallbacks
  (verified contacts/analytics); toaster sits above the bottom tab bar on
  mobile; bottom-nav labels unified with the sidebar (Wave 6 NAV_ITEMS)
  at 11px→12px; filter/tab rows scroll horizontally instead of wrapping
  into tiny targets.
- **Reduced motion**: global `prefers-reduced-motion` now also kills
  skeleton shimmer and entry animations and forces single-iteration.
- Tests: `tests/wave7.test.ts` (5 new; 64 total pass).

## Wave 7 — deferred (explicitly not done)
- Owner visual verdict on the deployed result — pending his deploy; this
  wave generalized on his «fix everything» approval, not on a pilot verdict.
- Full screen-reader pass with a real AT/browser — semantics were fixed in
  code (labels, tabs, roles, focus ring) but not AT-verified.

## Post-deploy fix (2026-12-24, after owner deploy + mobile screenshot)
- /followups whole-page error root cause: N+1 in getJourneyDue (per-opportunity
  inbound count + per-step fired query, full bodies) stacked with live-status
  and unified-queue queries. Fixed by batching (groupBy), fired-check from
  loaded emails, field selection, and per-section failure isolation.
- Mobile pass: overflow guard, stacking filter grids, scrolling 44px tabs,
  dialog inset/close, flexible pipeline, wrapping asset rows, bulk bar above
  bottom nav, touch-visible actions, 16px mobile inputs, header de-crowding,
  LTR 99+ badges.
- Companies vs opportunities: wording/hierarchy clarity only, no schema merge.
  Company = entity; opportunity (فرصة بيع) = one pursuit in a campaign/product.

## Post-deploy fix 2 (2026-12-25, owner screenshot after PR #13)
- /followups errored again («تعذّر تحميل المتابعات والجدولة») with 27 approved
  contractors + 99+ badge. Causes beyond the PR #13 N+1: due steps from the
  PAUSED insurance campaign (44) computed/shown on every load, retarget
  badge count loading full email bodies for 300 opportunities, sequential
  section awaits, all-or-nothing query sets in queue/live-status, and
  unguarded invalid dates. All fixed; sections now load concurrently and
  each data source degrades alone. Stopped-campaign pending actions stay
  visible with paused reason, no send-now; approved/held items unchanged.
- Tests: `tests/followups-load.test.ts` (6 new).
