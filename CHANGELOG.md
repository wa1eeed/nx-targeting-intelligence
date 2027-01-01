# Changelog

All notable changes to NX Targeting Intelligence. The format is based on
[Keep a Changelog](https://keepachangelog.com/). The project is not yet versioned with
semver tags, so entries are grouped by date.

## 2027-01-01 — Campaign detail: stage + run-log cards moved to bottom

### Changed
- Owner order: «فرص الحملة حسب المرحلة» and «سجل التشغيل» cards in
  campaign detail (performance tab) moved below all remaining content
  (after journey-step results, won deals, campaign opportunities and
  linked leads). Pure reorder, every element kept, no logic change.

## 2027-01-01 — Deploy build fix (duplicate JSX attribute)

### Fixed
- Coolify deploy of `6a6616c` failed at `npm run build`: duplicate
  `aria-hidden` attribute on two icons in campaigns journey editor
  (`FlaskConical`, `Play`) — TS17001 JSX error introduced in the
  campaigns redesign. Removed the duplicates; no element or logic change.

## 2027-01-01 — All-pages redesign merged, awaiting owner deploy + visual verdict

### Changed
- Every page redesigned in the Figma-inspired system with every
  element/state/button/link kept and no logic change, all merged to
  `main`: #94 home, #95 replies, #96 messages, #97 empty-queue
  sending-countdown fix, #98 targeting (leads + lead detail),
  #99 followups + schedule, #100 insights (analytics/funnel/revenue),
  #101 opportunities (list + board + detail), #102 tasks (list +
  detail), #103 landing pages, #104 instructions inbox, #105 campaigns
  (list + detail + new + edit), #106 settings, #107 search + remaining
  redirects verified.
- Final shared-components polish (this change, class-only): PageHeader
  line icon without its frame; UrlTabs, EntityCard, Card and
  CollapsibleCard consistent `rounded-[22px]` corners, soft shadow and
  teal-gradient active tab (`#046077` → `#0b3556`, as on messages).
  No element, text or link removed; no logic change.
- Stale `tests/mobile-ux.test.ts` messages-tab assertions updated to
  the post-#96 markup (scroll row `gap-2`, `min-h-12 … rounded-[16px]`
  shrink-0 tabs) and the Card radius assertion to `rounded-[22px]`;
  the mobile intent they guard is unchanged.
- Status: merged only — **not deployed**. Awaiting one owner deploy
  and the owner's visual verdict on the deployed surface before this
  counts as approved/live (tracked in `docs/TASKS.md` §0).

## 2027-01-01 — Messages page redesign, same elements

### Changed
- الرسائل redesigned in the Figma-inspired system (consistent with home
  #94 and replies #95): gradient active tabs with count circles, daily
  goal + sending-window countdown on a teal gradient panel, 22px message
  cards with contained state strips, line icons without frames, English
  numerals. Every element/state/button/link kept — inventory and
  before/after comparison in
  `docs/messages-redesign-inventory-2027-01-01.md`.

## 2027-01-01 — Replies page redesign (design only, same elements)

### Changed
- ردود العملاء restyled to the home decision-board system (teal gradients,
  22px cards, line icons without frames, balanced toolbar/funnel/cards)
  with every element, state, action and link preserved; box counters now
  shown from existing data. Inventory:
  `docs/replies-redesign-inventory-2027-01-01.md`.

## 2027-01-01 — Replies CRM funnel (stage bar, card badges, move from card)

### Added
- ردود العملاء opens with a CRM stage funnel bar (جديدة/مؤهلة/تم التواصل/
  ردّ وارد/اجتماع/عرض سعر/معلقة/مغلقة/بلا فرصة) with counts; clicking a
  stage filters the reply cards. One segment definition
  (`src/lib/inbox-funnel.ts`) feeds bar counts, the stage filter and card
  badges, so they never disagree.
- Inside a reply detail, inbox chrome (boxes, search, funnel, filter
  chips) is hidden — only back-to-list and the detail show.
- Each reply card shows three separate badges: المرحلة (opportunity stage),
  التصنيف (reply classification — still a filter, not a stage), المعالجة
  (waiting/done). Stage can be moved from the card menu; the funnel,
  counters and opportunity page reflect it (one status definition).

## 2027-01-01 — Tasks newest-first cards + grouped activity; replies inbox cards

### Changed
- Tasks default sort is newest first everywhere; task rows are complete
  cards (status/priority/type, company/campaign, age/due, next action,
  edit/cancel/retry/delete).
- «وش تنفذ فعلاً» groups operations by meaningful event with counts and
  latest time; scheduler heartbeats collapse into one health line
  (last check) instead of repeated «نبضة المجدول الداخلي» rows.
- Replies page opens as inbox cards (company, subject, snippet, time,
  classification, waiting); clicking a card opens the full detail
  (message + actions/stage/classification) with back-to-list; filters
  remain and are preserved.

## 2027-01-01 — Auto-reply detection fix (Automatic reply / تأكيد استلام آلي)

### Fixed
- «Automatic reply» subject and Arabic receipt acknowledgements
  («تأكيد استلام آلي», «استلمنا رسالتكم… سيتواصل معكم فريقنا») were
  classified human, stopping the journey and inflating real-reply
  counters. Detection now covers Auto-Submitted/X-Autoreply/
  X-Autorespond/X-Auto-Response headers (incl. nested Resend payloads),
  English automatic/automated subjects, and Arabic variants with
  normalisation; a human «تم استلام عرضكم» stays human.
- One human-reply definition (`humanReplyWhere`/`isHumanReplyEmail`)
  for counters, funnel, badges, journey-stop checks and the reply
  sticker — auto-replies excluded everywhere.
- Reclassifying to `auto_reply` undoes a false human-reply stop
  (stage back to Contacted/Qualified, journey reactivated, reply
  holds cleared, drafts stay drafts) when no other human reply exists.

## 2027-01-01 — تعليمات واردة own inbox page (owner design)

### Changed
- «تعليمات معتمدة» moved out of Settings into its own prominent sidebar
  section/page «تعليمات واردة» (`/instructions`, معالج التطوير الذكي)
  with the pending-decision badge beside it; Settings keeps a link card
  only, home decision card links the new page.
- Page is an inbox: pending cards (source/date/confidence,
  approve/reject/edit), exact empty state «لا يوجد تعليمات تحتاج قرارك
  حالياً» + «في حال وصول مقترحات وتعليمات تحسين جديدة ستظهر هنا»,
  approved list below explaining where approved instructions go
  (قواعد الرسائل والإرسال + AI workspace context) with edit/revoke
  on the same page.

## 2027-01-01 — Guides renamed to rules (owner naming)

### Changed
- User-facing «دليل الرسائل» is now «قواعد الرسائل والإرسال» everywhere
  (settings rail/section, search, flashes, MCP descriptions, compiled
  rules header), subtitle «القواعد اللي تكتب وترسل بها المنصة عنك،
  عدّلها مرة وتمشي على كل حملاتك». The proof rule (documented proof or
  declared absence, never invented) stays inside it.
- «دليل صفحات العرض» is now «قواعد صفحات الهبوط» with the analogous
  subtitle. Internal identifiers (`message-guide`, `get_writing_guidelines`,
  `get_landing_guide`) unchanged.
- Reference-templates section («قوالب الرسائل والدروس») removed from the
  settings UI; `emailTemplates` data dormant, no deletion, journey-step
  templates remain. Lessons are now «تعليمات معتمدة» inside
  «قواعد الرسائل والإرسال»: proposed vs approved counts, source/date,
  approve/reject/edit, one-line explanation.

## 2027-01-01 — No generic-email gate (owner correction)

### Changed
- Removed the generic-email block/warn from `campaignLaunchGates`, the
  readiness checklist item, and the writing-guide lesson. Most companies
  publish a generic inbox and it reaches someone in the company; a named
  Generic share remains a descriptive segment metric in
  analytics only, never a gate or penalty.

## 2027-01-01 — Funnel truth, honest metrics, formula critique

### Fixed
- «تم التواصل» advances on actual dispatch (`sendApprovedEmail`, the one
  send path): only New/Qualified move, later stages and OnHold/Won/Lost
  never regress. Idempotent backfill migration
  `20270101080000_contacted_stage_backfill` repairs opportunities with a
  dispatched outbound mail. Reply-rate denominator is contacted
  opportunities everywhere.
- One «رسائل طلعت» definition everywhere: dispatched incl.
  bounced/complained (`sentAt` set); «وصلت» is the separate delivered
  counter. Definitions in `counter-definitions.ts`, status sets in
  `campaign-metrics.ts`.
- Pipeline value is «قيمة تقديرية (أغلبها غير مدخلة)» with coverage %
  (valued/open) on home, funnel, campaign table, board and MCP forecast;
  qualification-weighted value hides below 50% coverage and is labelled
  ranking-only, never a forecast or win probability.
- A/B guard: minimum sample computed for a detectable (doubling) effect —
  floor 200/variant, ~750 click / ~2300 reply at live baselines — plus
  two-proportion significance. «العينة غير كافية للحكم» until both pass;
  no early winner; no-open steps judged by reply, not click.
- `get_conversion_report` root cause: it only counted landing
  visits/subscribers/bookings and swallowed query errors as zeros. It now
  always returns both funnels (landing + outreach) even at zero, with
  definitions and named query errors.

### Added
- Campaign KPIs (`get_campaign_kpis` MCP + insights panel): positive
  reply rate separate from any reply, meetings per 100 sent, segment
  performance (activity/sector, city, generic vs named email), formula
  cohorts by sent date pre/post 2026-12-30, pre-send data quality
  (generic-email %, expected bounce from history), and measurement-health
  alert («قياس الفتح مشكوك»: >=50 delivered in 48h with 0 opens, red
  banner on insights).
- `docs/CAMPAIGN-FORMULA-CRITIQUE-2027-01-01.md`: neutral critique of
  formula v6 (NXA-authored) against B2B standards — generic-inbox
  targeting, offer specificity, absent proof, competing CTAs, bilingual
  length, image/deliverability, sequence, subjects, spam triggers,
  measurement.
- Writing guide canonical section «قبل الإطلاق وبعده — دروس 2027-01-01»
  (reaches stored guides) and campaign launch gates
  (`campaignLaunchGates`: generic-email warn >50% / block >80%, named
  decision-maker, segment minimum, one offer/one pain, proof present or
  explicit none, single low-friction CTA, suppression/data-quality block,
  expected-bounce block >5%, measurement-health block, kill criteria
  before launch) plus readiness checklist items in the campaign form.

## 2027-01-01 — Activity image at top of email, no caption

### Changed
- Outreach email layout (owner 2027-01-01): the activity image now
  opens the message (before the body text) instead of sitting at the
  bottom, and the visible caption under it («صورة نشاط: ...») is
  removed entirely; the caption remains alt text only. One shared
  `withMedia`/`renderEmailHtml` path, so the actual sent HTML and the
  «شكل الرسالة عند العميل» preview are identical for every message
  type using an activity image. Video links stay after the body.

## 2027-01-01 — «وقفت المتابعة آلياً — رد العميل» sticker everywhere

### Added
- One shared `ReplyStoppedSticker` («وقفت المتابعة آلياً — رد العميل»)
  wherever the customer appears: opportunity list card, opportunity
  detail header, company profile header + messages tab, sent-message
  cards (messages queue + company messages), reply inbox card, hot
  board. «إيقاف الإرسال» is replaced by the sticker when follow-up
  already auto-stopped by reply.
- Sending-stage strips mark upcoming steps cancelled when stopped by
  reply: struck/muted with «لن تُرسل — رد العميل», never pending.

### Fixed
- Stage dots read «رد وارد» (one stage source, same as the status badge).
- One journey denominator = planned steps (first + one follow-up slot +
  closing) on message cards and the opportunity panel; stopped-early
  steps labelled cancelled.
- Polite deferral («حفظ بياناتكم… سنتواصل عند الحاجة») classifies
  `not_now`, never «يريد مكالمة أو اجتماعاً»; classification reads the
  reply body only, and a deferral body overrides a saved meeting guess.
- Duplicate reply timeline entries deduped; outbound dates show the
  sent date, not draft creation. «رد المؤسس» reads «يحتاج ردك».
- /followups: a replied customer never appears in «كل اللي بيطلع»,
  «إعادة الاستهداف» groups/counts/draft generation, or «المواعيد» due
  counts; on the hot board the sticker shows and next contact is the
  owner's manual decision.

## 2026-12-31 — Fix opportunities/campaign load error

### Fixed
- Opportunities list and campaign detail crashed («تعذّر تحميل الفرص/تفاصيل الحملة»): contact-channel icons carry onClick but lacked "use client", so server-rendered opportunity cards threw. Declared client component; regression test scans components for handlers without the directive. Taxonomy raw-field migration made idempotent (IF NOT EXISTS).

## 2026-12-31 — Sector/city filters per owner clarification

### Changed
- Sectors stay main canonical sectors including «أخرى» (owner
  2026-12-31), in a simple native dropdown «كل القطاعات» with counts
  and no search inside; sector normalization at ingestion kept, raw
  preserved in `sectorRaw`, sector backfill tools kept.
- Cities are not unified: stored values as-is, in an elegant
  anchored dropdown panel with a search field at its top, counts
  beside each city, button showing the selected city or «كل المدن».
  The previous search combobox (sector/city/campaign) is removed;
  campaign filter is a native select again. `cityRaw` stays dormant.

## 2026-12-31 — Typography scale + filter bar fix

### Changed
- SaaS type scale in tokens (owner 2026-12-31): secondary floor
  13px (`text-xs`), UI/body 14px (`text-sm`), reading 15px
  (`text-base`), headings 17/19/22/26, page title 24–28px,
  section title 16px; inputs 14px desktop / 16px mobile (no iOS
  zoom), tabular numbers. All `text-[9/11/12px]` removed.
- Filter flicker fixed: `AutoFilterForm` snapshots chosen values
  and re-applies them before paint during server re-render, so a
  selected city never flashes outside its field; external
  navigation clears the snapshot.
- Leads filters compact: stable fixed-width selects, search +
  sector + city first, secondary filters under «فلاتر إضافية»
  (auto-open when active) — one row, two at most on desktop.

## 2026-12-31 — Auto-apply filters + «الحملة» column

### Changed
- Filters apply immediately on change, platform-wide (owner
  2026-12-31): no «تطبيق»/«تصفية»/«ابحث» button on leads,
  opportunities, replies, landing pages, or the hot board.
  Selects/checkboxes apply on change, search text debounced
  (400ms, messages queue search too), Enter applies at once.
  URL params update in place (scroll kept, pagination reset),
  list and counts refresh from the server, subtle «يحدّث…»
  loading state. One shared `AutoFilterForm`
  (`src/components/auto-filter-form.tsx`, param rules in
  `src/lib/auto-filter.ts`).
- Project tasks now live in `docs/TASKS.md` (owner rule): recorded
  in repo documentation, deleted when completed; linked from README
  and SAAS plan. Open: bilingual email notification templates,
  WhatsApp completion + Meta templates, SaaS conversion summary.
- Contact channel icons redesigned (owner correction): unified
  single platform colour, elegant ~18px line icons in a subtle
  32px neutral chip, absent muted gray with slash, 44px touch via
  padding — no big multi-colour filled circles. Tooltips, aria
  labels and click actions unchanged.
- Leads list column «المصدر» renamed «الحملة" — it shows the
  source campaign name; full name in the tooltip, truncation
  visual only. Filter label «كل حملات المصدر» → «كل الحملات».

## 2026-12-31 — Contact channels as icons

### Changed
- قنوات التواصل shown as clear icons everywhere (owner 2026-12-31),
  never the words «بريد · موقع»: email envelope, WhatsApp glyph,
  phone, website globe. Present channel = full-colour filled icon,
  clickable (mailto/wa.me/tel/site in a new window) without opening
  the card; absent = muted icon with a slash and a «ما فيه …»
  tooltip. Tooltip + aria-label on every icon. One component
  (`contact-channel-icons.tsx`, definition in
  `src/lib/contact-channels.ts`) reused in the leads list,
  opportunity cards and the lead page header.

## 2026-12-31 — Lead page: tab counts, message status strip, analysis for us

### Changed
- Lead-page tabs renamed «فرص العميل المحتمل» and every tab
  (فرص العميل المحتمل/الرسائل/الإرسال الآلي) carries a count circle
  reconciled with its contents; zero shown muted (owner 2026-12-31).
- سجل الرسائل: each outbound message shows the status strip
  أُرسلت ← وصلت ← فُتحت ← نُقر الرابط ← ردّ with reached stages
  highlighted and full timestamps; bounced/complained/unsubscribed
  marked as the terminal outcome; unsent states labelled honestly.
- «تحليل الذكاء الاصطناعي — موجه لنا»: analysis is written for the
  user in four sections (وضع العميل المحتمل / الفرصة اللي نقدمها له /
  الأدلة المؤكدة بمصدرها وتاريخها / وش الخطوة الجاية); the MCP
  `claudeAnalysis` field now instructs that structure. Legacy
  outreach-style stored text is shown as-is under an honest label
  with confirmed evidence sources and the real next step — never
  rewritten into invented facts.

## 2026-12-31 — Sidebar: leads above opportunities

### Changed
- «العملاء المحتملون» moved above «فرص البيع» in the البيع sidebar
  group (owner 2026-12-31). Order only — same pages, routes, labels,
  and counters; the one nav definition feeds sidebar, bottom nav,
  and command palette alike.

## 2026-12-31 — Task counters: sidebar badge + tab circles

### Changed
- «قائمة المهام» sidebar item (moved under «المتابعة والمواعيد» in شغل اليوم, renamed from «المهام ووش تنفذ», route /tasks unchanged) now carries a count badge = tasks
  needing action (pending + failed), and every tasks tab
  (معلقة/قيد التنفيذ/فشلت — تحتاجك/خلصت/الكل) shows a count circle
  beside its label, zero muted, failed red when non-zero — same pattern
  as message tabs (owner 2026-12-31).
- Followups tabs («كل اللي بيطلع»/«إعادة الاستهداف»/«المواعيد») show
  count circles from the same counts the page summary already computed
  (queue exact count, retarget attention, due reminders = sidebar
  followups badge definition), zero muted.
- Metric dictionary rewritten in plain Saudi (owner 2026-12-31): plain
  titles, one sentence with example numbers per metric, period tags
  «الفترة: وضع الفرص الحين / من أول ما بديت / لين اليوم», no pipeline
  jargon. Definitions match the same calculations; math unchanged.
- TikTok deleted radically (owner 2026-12-31): nav item, page route
  (redirects home), settings tile, search/command entries, MCP social
  tools, due-publish cron. DB data dormant, nothing destroyed.
- Landing pages upgraded to section builder (hero/features/CTA/form,
  generic white-label) with per-page tracked URL (UTM), copy-tracked-link
  and open-in-new-window buttons, visit/click/form-submit counts, CTA
  click tracking endpoint, UTM captured on lead submit, tracked link
  copyable from the campaign page for campaign messages.
- One definition in `src/lib/task-lanes.ts` feeds the sidebar badge,
  tab circles and list filters; lanes are mutually exclusive and sum
  to «الكل», so counters reconcile with list totals.

## 2026-12-31 — Offer catalog deleted, ordered instructions, launch clarity

### Changed
- «خدماتنا ومنتجاتنا» catalog DELETED from settings UI entirely (owner
  decision, not optional/collapsed): no catalog editor, no completeness
  or checklist dependence, no MCP workspace-context dependence, no
  opportunity datalist. Underlying columns stay dormant, writes closed,
  no data destruction.
- Campaign wizard step 1 asks «وش تبيع في هذي الحملة؟» as free text; the
  campaign offer is the source in the briefing the platform/AI reads.
  Wizard copy is tenant-generic, identity from settings, no NX
  assumptions (white-label ready).
- «كيف نشتغل» restructured into ordered structured fields — 1. تعليمات
  عامة، 2. كيف نختار العميل المحتمل، 3. وش الممنوع، 4. نبرة الكلام —
  each with one-line purpose and example; duplicate instruction boxes
  removed (writing guide and send limits stay in their own sections).
- Unwritten templates («ما انكتبت للحين») carry an elegant segmented
  countdown per card plus a tab hero to the earliest generation, labelled
  «سيتم توليد المحتوى خلال» (days/hours/minutes/seconds), with generation
  and step-due full timestamps on the card. Generation moment is real:
  due date minus 12h; the dispatcher generates personalized content then
  via the configured AI provider through the proofreading gate (then
  approval/outgoing), or creates a visible MCP-executor task when no
  provider is connected.
- Campaign launch clarity: prominent «أطلق حملة جديدة» primary button,
  wizard first screen explains the end-to-end flow in three lines, every
  step header shows «الخطوة X من 5» with its outcome, review opens with
  one plain summary sentence, and «جرّب بلا إرسال (مسودة)» dry-run
  creates a stopped draft only.

## 2026-12-31 — Wizard journey choice + ease gaps (AI writing, domain, import, help)

### Added
- Explicit journey choice first in wizard «الرسالة والرحلة»: «رسالة وحدة»
  (no follow-up ever, confirmed in UI/review) vs «سلسلة متابعة (ننصح
  فيها)» with visual timeline — first message, then editable steps
  (clicked +18h, no-open +3d, closing +12d defaults; trigger/delay/on-off/
  subject/body/preview per step, add/remove, max 5 in wizard), stop
  conditions stated (reply/bounce/unsubscribe stops the sequence). Choice
  persists into the campaign journey on save; templates set journey type.
- In-platform AI message generation «اكتب لي الرسالة بالذكاء» via the
  configured provider adapter (Anthropic/OpenAI, provider-agnostic):
  formula pipeline — lead problem first from researched dated evidence,
  one pain, max two solution lines, one easy question, details link,
  fixed closing; tone choice; sample personalized preview with evidence
  highlighted; missing evidence stated («ما عندنا معلومة مؤكدة») with
  generic segment pain, never invented; output passes proofreading gate
  or is flagged editable. Disabled state explains connecting a provider
  or writing manually/from template; never fake generation.
- Guided sending-domain setup: numbered steps, copy buttons per record,
  verify button with real DNS per-record pass/fail in plain Arabic and
  what to do next on failure.
- Lead import: CSV upload or paste from Excel, column-mapping preview
  (Arabic/English header guess), dedupe/already-in-platform/suppression
  counts and human errors before importing; only valid rows import.
  Binary .xlsx explained honestly (save as CSV / paste), direct xlsx
  parsing documented phase 2.
- Contextual «وش هذا؟» hints on wizard journey/target/limits, first-run
  checklist next step highlighted «ابدأ من هنا».

## 2026-12-31 — Self-serve SaaS readiness phase 1 + provider-agnostic AI access

### Added
- Guided campaign launch wizard (وش تبيع ولمن → من نستهدف → الرسالة
  والرحلة → حدود الإرسال والاعتماد → مراجعة وإطلاق): settings-prefilled
  offer, smart-search/upload/existing-leads source, template library with
  preview and proofreading gate, plain limit defaults, local draft
  autosave, progress + human Arabic validation. Campaign created
  stopped/draft; launch only on explicit review confirmation showing
  limits/window/approval mode. No MCP needed to launch.
- First-run checklist on home (ملف شركتك، وش نبيع ولمن، بريد الإرسال،
  أول حملة، مراجعة أول رسائل): exact links, real-state completion,
  dismissible, disappears when done.
- Settings guided completeness: every section مكتمل/ناقص/اختياري with
  what is missing and why it matters, fixed in the same section.
- Provider-agnostic MCP: «ربط الذكاء الاصطناعي (MCP)» for any MCP client
  (Claude, ChatGPT, others), same tools/permissions, per-client
  instructions, قراءة/كتابة/إرسال permission groups, connection test.
  Claude-specific UI copy renamed platform-wide.
- AI provider API scaffold «مزودو الذكاء الاصطناعي» (Anthropic/OpenAI):
  AES-256-GCM encrypted keys, model selection, enable/disable, connection
  test; disabled by default, platform works without. Adapter interface
  provider-swappable.
- Public API keys «مفاتيح API»: shown once, SHA-256 hash stored, revoke,
  قراءة/كتابة/إرسال permissions, plain rate limit. REST surface phase 2.
- SaaS conversion audit checklist in docs/future/SAAS.md: done vs phase 2
  with evidence; multi-tenancy/billing/English not built, marked phase 2.

## 2026-12-31 — Settings audit: generic copy, no duplicate tabs, lessons approval gate

### Changed
- «وش نبيع ولمن» section: duplicate inner tabs (الشركة/وش نبيع/السياسات/
  الحدود) removed — the side rail is the one navigation level; sections
  stacked with human headings (معلومات شركتنا / خدماتنا ومنتجاتنا /
  كيف نشتغل / حجم كل جولة بحث), each explaining what it feeds. Services/
  products now state the AI uses them to choose the lead and write the
  message, with an example. Zero NX-specific settings copy; tenant
  identity comes from company profile fields only.
- «القوالب والدروس» → «قوالب الرسائل والدروس»: templates labelled
  reference-only (read before writing, never sent alone; journey steps
  are the sending templates) with preview and count.
- Lessons mechanism made transparent and gated: AI proposals carry
  source + confidence and land as «اقتراح غير معتمد»; legacy sourceless
  lessons are pending too. Only owner-approved lessons reach
  `get_workspace_context`; pending count is reported, never applied.
  Owner approves/rejects/edits in Settings; `save_business_learning`
  now requires a source.
- Dead fields products/pricing/idealCustomers (read nowhere): writes
  closed, columns and data kept. Audit table in docs/CONFIGURATION.md.

## 2026-12-31 — Lead terminology: «عميل محتمل» everywhere

### Changed
- Owner-approved terminology: iSales targets companies OR individuals
  (leads), so generic platform copy no longer assumes شركة. ~340 strings
  across 88 files now say «عميل محتمل / العملاء المحتملون» with masculine
  grammar/pronouns: situation/next-step cards («ننتظر رد العميل
  المحتمل»), evaluation card, buttons, hints, empty states, settings,
  message guide, claim-evidence errors, flash/log summaries, export
  headers, search/command-palette groups, and MCP tool descriptions.
  Nav item and page title «الشركات» renamed «العملاء المحتملون» (filters
  and counts unchanged; the underlying entity/route stay as-is until the
  SaaS entity-type work). Kept only where the record truly is company
  data or customer content: tenant company profile in settings
  (اسم الشركة الرسمي/وش تسوي الشركة), booking-form visitor company
  field, campaign/quick-task examples (شركات مقاول/لوجستية),
  company-registry trigger facts, company-size field, merge-tag example
  value, and شركتنا/شركتكم inside message content. A grep-gate test
  (`tests/platform-generic-copy.test.ts`) fails on generic شركة/شركات
  copy outside that allowlist.

## 2026-12-31 — Generic SaaS-ready platform copy; iSales wordmark

### Changed
- Platform copy genericized everywhere (owner: iSales is the SaaS
  foundation for any company, not only NX). «احتياج مؤكّد لخدمة NX —
  مُثبت» is now «احتياج مؤكد لخدماتنا ومنتجاتنا — مثبت»; settings,
  guides, MCP tool descriptions, WhatsApp activation/panel, offerings,
  qualification, landing template, diagnostics and layout metadata say
  «خدماتنا/منتجاتنا/شركتنا» or iSales instead of NX. Tenant identity
  stays only where it belongs: logo/header, sender/signature settings
  fields, company profile, and actual campaign/message/landing content.
  Ready WhatsApp texts and email brand now take the sender name from
  signature settings with a generic «فريقنا» fallback (email brand header
  renders only when configured). A grep-gate test fails on NX-specific
  platform copy outside the allowlist (logo, comments, NXDOMAIN, public
  tenant pages).
- iSales logo developed in the sidebar: the redundant «NX Solutions»
  subtitle under iSales is removed, and «iSales» is now an elegant
  wordmark (`isales-wordmark.tsx`) — teal-blue gradient extrabold «i»,
  quieter semibold «Sales», tight tracking, small teal dot accent,
  balanced with the existing logo mark, dark/light aware. Same wordmark
  in the mobile topbar (icon-only «i» + dot on narrow screens, the
  collapsed state) and the login brand panel; accessible name «iSales»
  preserved. Screenshot evidence deferred: no browser/screenshot tooling
  in the repo environment; owner visual verdict after deploy.

## 2026-12-31 — Company situation in human words; actions look like buttons

### Changed
- Company/opportunity next-step card rewritten (owner screenshot): the
  non-human «الخطوة التالية: بانتظار الرد… الموعد: عند وصول الرد / الشرط:
  رد العميل يوقف…» label chips are gone. One shared situation card
  (`next-step-card.tsx`) in plain Saudi lines — «الوضع الحين: ننتظر رد
  الشركة» / what happened / «وش تسوي: لا ترسل لهم شي جديد الحين…» /
  «متى: …» with the full timestamp, the next scheduled date or «ما فيه
  خطوة مجدولة», and «آخر رسالة طلعت» with its full timestamp. All states
  audited to the same pattern: awaiting reply, scheduled, replied,
  meeting/quote, bounced, complained/unsubscribed/suppressed (new
  address-decision states), approved, ungenerated, held/closing, frozen,
  follow-up, closed, stopped. No-action states say «ما عليك شيء»
  explicitly, and the company page no longer shows a «راسلهم بريد» button
  next to «لا ترسل لهم شي جديد الحين» — it appears only when sending is
  actually the next action.
- «سجّل مكالمة صارت» wide outlined banner replaced with a real filled
  «سجّل مكالمة» button (phone icon, aria-expanded) that opens the form
  panel; helper text sits outside the button. Call/WhatsApp links are
  filled secondary buttons; the no-phone note is plain muted text, not
  clickable-looking. Interest row labels humanized: «رسائل طلعت /
  انفتحت / انضغطت / مهام تواصل مفتوحة».
- Action-affordance audit (company, opportunity, replies, tasks,
  campaigns, landing pages): shared `Button` now carries pointer cursor
  and a visible focus ring everywhere; collapsible-card headers are 44px
  with focus ring; board «حدّث الخطوة الجاية والموعد», replies intent
  filter, tasks cleanup, and landing «صفحة عرض جديدة» disclosures look
  like the buttons they are; campaign follow-ups explainer rewritten in
  plain words with a chevron disclosure.

## 2026-12-31 — Campaign lifecycle: archive by default, delete wizard, organized pool

### Added
- «أرشفة الحملة» is the default way to end a campaign: stops all work,
  hides from active lists (only the مؤرشفة filter shows it), preserves
  history/provenance, reversible back to Paused (never straight to Active).
- Delete wizard with exact impact counts before confirming (companies,
  contacted vs never-contacted, opportunities, pending messages/actions,
  sent history, replies). Safe defaults: pending work is cancelled (new
  `Cancelled` email status, never orphaned into sendable no-campaign mail),
  opportunities are closed/archived with reason «انحذفت الحملة» and the
  campaign-name snapshot, companies stay in the pool tagged with
  `sourceCampaignNames` + `lastContactedAt`, sent/reply history keeps the
  campaign-name snapshot, and the suppression list is never touched.
  Hard-deleting companies/opportunities is an explicit opt-in checkbox with
  counts, never the default, and blocked when replies or meetings exist;
  companies with any sent/reply history are kept even then.
- Companies page filters: source campaign, contacted vs never-contacted
  (with reconciling counts), has-opportunity; archived bucket unchanged.
  Opportunities hide archived/closed-by-deletion by default with an
  «أظهر المؤرشفة والمغلقة» toggle.
- Re-targeting guard: a company contacted before (including in deleted or
  archived campaigns) shows its prior-contact history and a cooldown
  warning on its page before new targeting; dedupe by domain/email
  unchanged.
- Schema: `Campaign.archivedAt`, `Company.sourceCampaignNames` +
  `lastContactedAt`, `Opportunity.campaignNameSnapshot` + `archivedAt` +
  `archivedReason`, `EmailMessage.campaignNameSnapshot`, `Cancelled`
  email status (migration `20261231030000_campaign_lifecycle_organization`).
  Live data untouched; needs the usual owner deploy.

## 2026-12-31 — Messages page: four tabs the owner can read at a glance

### Changed
- Seven queue tabs («يحتاج اعتمادك/جاهزة للاعتماد»، «معتمدة بتطلع
  لحالها»، «طلعت»، «مجدولة لاحقاً»، «واقفة تحتاج قرارك»، «ناقصها
  محتوى»، «ما وصلت») confused the owner — he could not tell held from
  ready-to-approve, nor what the last two were. The page now has four
  tabs: «بتطلع لحالها» (approved + overflow + scheduled closings +
  AI-mode drafts, each card tagged with reason/date, اليوم/لاحقاً split
  line), «تحتاج قرارك» (genuine owner decisions only: held/releasable
  and owner-approval-mode drafts; AI-mode drafts never appear here),
  «ما انكتبت للحين» (follow-up templates the system rewrites per company
  before their date, no approve button, «ما عليك شيء»), and «طلعت» with
  filter chips الكل/وصلت/انفتحت/انضغطت/ما وصلت (bounced/failed/
  complained with the reason on the card). Backend lane definitions are
  unchanged and map into tabs mutually exclusively, so counts reconcile
  and totals are preserved; old ?lane= links land on the new tab+filter,
  and nav/live-status/home links use the new names. Live data untouched;
  needs the usual owner deploy.
- «بتطلع لحالها» carries the owner's elegant segmented countdown
  (أيام/ساعات/دقائق/ثواني, «سيتم إرسالها خلال»): a hero timer to the next
  window opening (or tomorrow's overflow dispatch when the daily cap is
  full) plus the «هدف اليوم» progress bar, and a per-card timer to its
  scheduled slot — real for closings/cooldown dates, labelled
  «موعد تقديري» when estimated from queue position, spacing and
  hourly/daily caps. Tabular numerals, fixed segments (no layout shift),
  RTL/dark/mobile, reduced-motion respected.
- One restrained touch per page: bounce-rate gauge vs the stop threshold
  with distance-to-stop in Settings; reply waiting badge («ينتظر من
  ساعتين», amber at 4h, red at 24h, open replies oldest first); stage
  progress dots on opportunity cards (مستهدفة/بانتظار الرد/مهتمة/اجتماع/
  مغلقة, honest status mapping); campaign message funnel strip
  (مستهدفة→طلعت→وصلت→انفتحت→انضغطت→ردت) with conversion % per step
  from the same status counts.

## 2026-12-31 — Approved overflow stays approved, tagged, auto-rescheduled

### Fixed
- 36 AI-approved contractors messages reverted to Draft on 2026-12-30 to
  enforce the 80/day cap read as «يحتاج اعتمادك» although the campaign is
  AI approve+send and no owner approval was needed. Approved daily-cap
  overflow now stays Approved in «معتمدة، بتطلع لحالها» with a due-state
  tag («فائض أمس، مجدولة اليوم» / «فائض حد اليوم، بتطلع بكرة») plus the
  scheduled window on the card, a today/tomorrow split line under the
  ready tab, automatic rescheduling at the next window/cap reset with
  the original approvedAt kept, and oldest-approved-first dispatch so
  overflow sends before new messages. No manual hold, no re-approval.
- In a RestrictedAutoSend campaign the awaiting tab is labelled
  «جاهزة للاعتماد الآلي», its cards state they need no owner approval,
  and nav/live-status «يحتاج قرارك» counts exclude those drafts.
  ManualApproval campaigns keep «يحتاج اعتمادك». Lane membership and
  counts are unchanged and mutually exclusive. Live messages untouched;
  needs the usual owner deploy.

## 2026-12-30 — Proofreading rule lives in the platform, with a gate

### Added
- Owner caught a queued message reading «شفنا أعجبنا أن شركتكم» (stacked
  opening verbs) and «250 مشروعاً» (tanween) and ordered the proofreading
  rule into the platform itself. The writing guide now carries a canonical
  mandatory section «التدقيق اللغوي قبل الاعتماد — معتمد 2026-12-30»
  (full Arabic+English proofread before approval, no duplicated
  verbs/words, zero tanween, unified Saudi colloquial, RTL number/bidi
  preview; pattern scan alone is not enough). Stored guides receive the
  section in-memory on read, so `get_writing_guidelines` serves it after
  deploy without reseeding.
- Automated gate (`src/lib/proofreading.ts`): draft create (UI/MCP),
  draft edit, and approval (every source, incl. bulk approve and journey
  auto-send via `approveEmail`) reject Arabic text containing tanween,
  an exact consecutive duplicated word, or stacked opening verbs, naming
  the offending word in Arabic. URLs, emails, placeholders, punctuation
  and line breaks never false-positive. System journey drafts are still
  created (so the step does not refire forever) but cannot be approved
  until fixed. Existing approved queue text is untouched by this change;
  fixing it is separate owner-ordered work, and this gate needs the usual
  owner deploy to go live.

## 2026-12-30 — Daily sending limit lives in one place

### Fixed
- The daily sending limit appeared twice (Settings limits tab and
  Settings → وقت الإرسال وحدوده), so the owner could not tell where to set
  outreach to 80/day while reserving 20 of the shared Resend allowance for
  platform notifications/signals. The duplicate input is removed from the
  limits tab and replaced with a pointer to the one place.
- Saving the limits tab can no longer reset the cap: it previously parsed
  an absent daily-limit field to 20 and overwrote `globalDailyLimit` /
  `maxEmailsPerDay`. It now preserves both keys exactly.
- Labels say plainly which limit is which: «أقصى رسائل استهداف باليوم من
  كل الحملات» (the all-campaigns daily total, where the Resend reserve is
  protected), «الحد اليومي الافتراضي لأي حملة» (inherited unless a campaign
  customizes), and «الحد اليومي لهالحملة بس» on the campaign form, which
  now also shows the effective cap after the all-campaigns total — the
  smaller of the two is what actually sends. The campaign page shows the
  same effective number. No live values were changed by this fix; the
  owner sets 80 himself after deploy.

## 2026-12-30 — Outreach advice applied + suppression summary

### Changed
- Writing guide now carries the owner-approved 2026-12-30 outreach rules:
  short first message with one activity-specific pain and one easy reply
  question (no full feature dump), a three-message maximum journey
  (clicked follow-up next business morning, one day 3-4 angle change,
  closing day 10-14), and quality-before-quantity targeting with
  suppression checks before approval.
- Suppression list shows a clear summary above it: bounced, complained,
  and unsubscribed counts separately.

## 2026-12-30 — Unsubscribe counter tells the truth

### Fixed
- Deliverability counters no longer call every suppressed address an
  unsubscribe. Live list at the fix: 41 suppressed = 39 bounced, 1
  complained, and exactly 1 real unsubscribe. `unsubscribed` now counts
  only the unsubscribe reason; `suppressedTotal` carries the wider
  do-not-contact total, and both are labelled plainly in Settings.
- Suppression list reasons now read in human Arabic («ارتدت رسالته»,
  «ألغى اشتراكه», «اشتكى كرسائل مزعجة») instead of raw provider codes.

## 2026-12-30 — Clear, editable delivery stop settings

### Changed
- The two overlapping bounce/complaint stop rules are now one plain-language
  rule in Settings → سلامة الإرسال: «إيقاف الإرسال التلقائي إذا ارتفعت
  الرسائل المرتدة أو الشكاوى». The old scheduling fields were removed and
  replaced with a pointer, so no duplicate or contradictory settings remain.
- Every value that was fixed in code is now editable in the platform and
  enforced at send time: on/off, scope (all automated messages or first
  messages to new addresses only, with follow-ups to already-delivered
  addresses continuing), bounce percentage, recent-day window, minimum sent
  count, complaint on/off and percentage, and the repeated-bounce domain
  rule (on/off, count, share, window). Defaults preserve the live rule:
  bounce stop on, above 5%, last 7 days, after 50 sent, all automated
  messages; complaint stop off at 0.3%; domain rule on at 3 bounces and
  50% within 90 days.
- Current numbers, stopped/not-stopped state, exact reason, scope, and next
  step are shown above the fields. Notifications, dispatcher status, MCP
  descriptions, and deliverability copy use the same human wording; «حارس
  الارتداد» and «الديسباتشر» were removed from owner-facing surfaces.
- Legacy settings migrate on read and stale legacy keys are removed on save.
  Sending limits, window, spacing, approval modes, and formula v5 unchanged.
  No database migration.

## 2026-12-29 — Owner visual verdict corrections

### Changed
- Home is today's decisions only: «أهم الفرص», «ملخص اليوم», «اطلب شغل»
  and folded analytics removed from home (each has its own page); decisions
  + pipeline value + 7-day strip, then the page ends.
- Shell: clear-meaning sidebar icons at one size/weight, readable counter
  badges beside labels, topbar = search + notifications + one account menu.
- Messages: quieter header, readable section count circles, calm message
  card (company, subject, one status, one labeled date), «اعتماد» the only
  primary; «إرسال الآن» moved to the More menu with the difference stated.
- Cards horizontally balanced in RTL via labeled fixed data columns
  (container query): opportunities/companies/campaigns read like a calm
  table on desktop, stack on mobile. Badge moved to the end zone.
- Formula v5, limits, window, approval modes untouched; no migrations.

## 2026-12-29 — Counter/dispatcher clarity (live audit fixes)

### Fixed
- Dispatcher status (MCP `get_dispatcher_status` + new settings panel)
  names the governing layer: global values are an overall safety ceiling
  and defaults for campaigns without overrides; each active campaign's
  effective daily/hourly caps are shown and the narrower layer wins, so a
  wider global ceiling (300/day, 09:00–17:00, Sun–Thu) can never widen a
  campaign's owner limits (100/day, 20/hr, 07:00–15:00, all days). No
  limit, window, spacing, formula v5, or approval mode changed.
- Dispatcher state no longer says plain «شغال» while the bounce guard has
  automated sending stopped: `stateAr`/`automatedSendingBlockedNow` carry
  the exact guard reason, numbers, and next step in MCP and UI.
- Reply counters reconcile: performance `repliesReceived` (real customers,
  test excluded) now ships with `repliesInboxTotal` (inbox-list scope,
  test included), `repliesExcludedAsTest`, and written definitions
  (`src/lib/counter-definitions.ts`); home/inbox labels state the scope.
- Sent counters renamed by meaning: dashboard `sentTotal` (sent lane,
  bounced excluded) vs schedule `dispatchedTotal` (handed to provider,
  bounced included — was also called `sentTotal`) vs deliverability
  period sent (provider-handed within 7/30/90 days, bounced included),
  each with its definition in the payload/UI label.
- Activity images: usage split into `sentUses`/`draftUses`; candidates
  already sent before the approval registry existed are labelled
  «مستعملة فعلياً… غير معتمدة بعد» in MCP and settings. Usage is not
  approval — nothing was approved on the owner's behalf and what gets
  sent did not change.

## 2026-12-29 — Owner decisions execution pack

### Added
- `approve_activity_images` MCP tool (growth-write guarded): bulk-approve
  candidate activity images, each with its documented activity; images
  without an activity or an https URL are skipped and reported.

### Changed
- Message lane tabs: ordinal numbers (1/2/3) removed; each tab carries a
  count circle with its real message count under the current
  campaign/search filters. Zero shows as a muted 0, never hidden.

## 2026-12-29 — UX page-by-page product reorganization

### Changed
- Owner-confirmed five-point UX standard written in `docs/UX-STANDARD.md`
  and applied to every page: one page = one job, one primary action, no
  duplicate navigation/counters, no text stuffing, progressive disclosure,
  employee scenarios, five-second test, delete/merge/hide first.
- Unified card anatomy (`EntityCard`) and click contract platform-wide;
  opportunity card represents the opportunity (short display name, stage
  badge, value, next step) with the company as secondary context linking
  to its page. Long opportunity need appears only on the detail page.
- Home: decisions first, one KPI strip, pipeline value once. Messages:
  approve is the only primary, lane counters removed. Followups: priority
  line then tabs. Tasks: duplicate today list removed.
- Opportunities/companies: compact filter toolbar, duplicate latest rail
  and bucket counters removed, one badge per card. Company/opportunity/
  campaign detail: compact entity header, no gradient hero, no duplicated
  stats/funnels/timelines.
- Settings: 19 overflow tabs replaced by a grouped section rail; live
  queue panel removed from settings; advanced folded. Insights: one
  number per meaning. Landing/social/search: unified cards, no in-page
  counters.
- One date/number language: Arabic relative time, Latin digits, `%`.
  Search results use short opportunity names, Arabic statuses, entity links.
- Formula v5, sending limits/window and approval modes untouched; no new
  automatic sending; no migrations; deep links preserved.

## 2026-12-29 — Queue triage, safe A/B setup, WhatsApp activation guide

### Added
- Tasks: «مهام اليوم» ranked queue (failed → stuck → running → priority →
  oldest waiting, rule printed on the page) with per-row reason and
  due/waiting state; explicit lane sort (`?sort=priority|oldest|newest`,
  preserved across lanes/pagination, first-100 coverage labelled when a
  lane exceeds it); cleanup panel with visible rules (pending ≥7d →
  reversible cancel, failed ≥14d → retry/delete, finished ≥30d →
  irreversible delete labelled as such; nothing auto-deleted); reconciling
  counters line from the same health source as the cards/lanes; per-lane
  empty states that state the next step. No task due-date/archive field
  exists yet — waiting age/claim expiry and cancel→retry are the honest
  stand-ins, stated on the page.
- Followups: «وش أولويتك اليوم؟» summary strip reusing the exact tab
  counts (schedule + queue + retarget = total), ordered by owner action,
  with an all-zero empty state that says what happens next.
- Journey A/B safe-activation setup (not activated): enabling A/B on one
  follow-up step auto-disables it on every other step; variant B is
  subject/intro only within formula v5 (fixed marketing text, link and
  closing never change), long B intros warn in-editor; printed sample
  warning — judge replies first, then clicks, no winner before adequate
  sample and 95% significance.
- Settings WhatsApp: 8-step Meta Cloud API owner activation guide inside
  the WhatsApp section (Business account/verification, WABA + dedicated
  number, app + system-user permanent token, IDs, marketing/utility
  templates, documented opt-in, webhook, staged safe test) with a clear
  disabled/manual status banner. No subscription, number activation, or
  send performed.
- `docs/COMPLETION-2026-12-29.md`: completion record covering the five
  corrections, replies page, dispatcher/activity images, queues, A/B,
  WhatsApp and external limits (coordinator fills verified results).

- Backend UI integration: structural-failure requeue section on
  `/followups` (count + Arabic reason/next step per message, two-step
  confirmation, exact result with skips); bounce-guard state panel in the
  settings deliverability center (Arabic reason + next step when blocked,
  rule + numbers when clear); test-data tagging in settings (dry-run
  preview then confirmed apply, no deletion) with a «عرض بيانات الاختبار»
  toggle on the followups hot-contact section, which surfaces
  `contact.missing`/`needsNumberSearch`/`nextStepAr` (number_search task
  linked under channel-tasks «أخرى»).

### Removed
- Duplicate in-page navigation (owner rule 2026-12-29, documented in
  `docs/DESIGN-SYSTEM.md`): outreach tabs strip on `/followups` (duplicated
  the sidebar), count badges on followups tabs and tasks lane pills,
  counters line on `/tasks`, numeric badges/totals in the followups
  priority summary. Counters live in the sidebar only; in-page status
  filters/sort/section switchers that change the page's own content stay,
  simplified. Settings had no duplicate nav to remove.

## 2026-12-29 — Corrections backend: recipient gate, structural requeue, test data, hot-without-number, dispatcher

### Added
- Pre-send recipient gate inside the real send path (`checkEligibility`,
  every manual/bulk/journey/dispatcher/retry send): strict syntax,
  suppression by address AND whole domain, the address's own
  bounce/complaint history, repeated-bounce domain block (≥3 bounces in
  90d and ≥50% of dispatched to the domain), and MX verification where
  only a confirmed NXDOMAIN blocks — DNS failure/unverifiable never blocks
  alone. Blocks record the exact hold reason with Arabic label + next
  step; owner limits (100/day, 20+20/hour, 07:00–15:00 Riyadh), approval
  modes and formula v5 are unchanged.
- Bounce guard: 7-day bounce rate >5% on a sample of ≥50 dispatched
  pauses AUTOMATED dispatch (manual owner sends still work), raises one
  notification per day with the Arabic reason + next step, and is exposed
  in eligibility results, the deliverability center and MCP
  (`get_bounce_guard`).
- Provider-failure classification (structural / transient / recipient /
  unknown) at send time with `failureKind/failureCode/failureAt/
  originalFailure/requeueCount/requeuedAt` audit columns. Structural
  failures (unverified domain, invalid key, provider account/quota, bad
  From) park as `structural_failure` instead of burning retries;
  transient keep bounded auto-retry; recipient-invalid suppresses the
  address. `listStructuralFailures` / `requeueStructuralFailures`
  (service + MCP, dry-run supported) requeue them after the cause is
  fixed — same row/content/journey step, no deletion, duplicate-step and
  exact-duplicate guards, no daily-cap/cooldown charge for the original
  failure, caps/window still apply to the resend. Pre-classification
  rows (the 2026-12-29 unverified-domain batch) classify from their
  recorded delivery events; the migration pre-labels the clear cases.
- Test-data flag on Company (`isTest/isTestReason/isTestMarkedAt`;
  opportunities/messages inherit via company): excluded by default from
  stats, counters, hot lists, reports, follow-ups, queues, dispatcher,
  triggers and deliverability; explicit `includeTest`/`onlyTest` filters
  in listing services + MCP. Auto-tag on upsert (اختبار/test name or
  known owner email), owner-reply auto-tag at inbound, conservative
  migration name backfill + `tagKnownTestData` service/MCP backfill
  (dry-run, manual clear is sticky, nothing deleted).
- Hot-without-number: phone/WhatsApp completed from the company record
  AND its contacts (verified first, ineligible channels skipped, wa.me
  link parsed); `contact` on every hot row names missing channels and
  `needsNumberSearch`. With no number, a `number_search` channel task
  precedes any call task and the notification does not escalate as
  «call now»; completing the search creates the call task when a number
  now exists.
- Dispatcher MCP control (`get_dispatcher_status`, `set_dispatcher`,
  `run_dispatcher_tick`): root cause was no dispatcher tool at all —
  only raw `operationLimits` writes, permission-guarded off and bypassing
  the scheduling save path. Stop is always allowed (fail-safe); start
  requires the owner's scheduling permission, re-stamps the
  auto-dispatch since-gate against backlog bursts (explicit structural
  requeues still dispatch), preserves every limit/window, and returns
  the read-back state.
- Activity images via MCP fixed: root cause was the approved registry
  alone reading as zero while used-in-mail images lived only as Settings
  candidates. `list_activity_images` now returns approved images plus
  clearly-labelled candidates with both totals; candidates are never
  silently promoted.
- Migration `20261229160000_email_gate_requeue_test_data` (additive only)
  and `tests/corrections-backend-2026-12-29.test.ts` (18 tests).

## 2026-12-29 — Settings/integrations/landing/public UI complete

### Added
- Settings tabs: deliverability center (7/30/90 bounce/complaint/suppression
  vs safety limits, 30-day trend, live SPF/DKIM/DMARC checks with step-by-step
  Arabic fixes, Resend domains), Saudi triggers (rule CRUD/evaluate/schedule,
  manual facts, events — source existing/manual/webhook explicit on every
  rule and event, no live registry/tender source), booking settings + public
  link + upcoming bookings, WhatsApp (manual default, Meta primary /
  360dialog alternative, provider disabled until owner decision, templates,
  opt-in with immediate stop, message log), phone (provider settings/test,
  log-a-call with outcome/follow-up/summary/transcript, call log), CRM
  connectors Brevo/HubSpot/Zoho (demo default, interested-only sync, masked
  secrets), Webhooks (outgoing CRUD/test/delivery log with retries, incoming
  signed webhook documented with examples).
- Landing pages: conversion funnel 7/30/90 with UTM breakdown, subscribers
  with double opt-in status and nurture step/exit, page visits linked to
  company/contact/subscriber, public subscribe form rules.
- Public pages: `/booking/[slug]` (real slots from settings, day/time
  picker, confirmation + cancel, full/error states) and `/subscribe` +
  `/subscribe/confirm` (explicit consent, double opt-in). Middleware public
  paths: `/api/booking`, `/api/subscribers`, `/api/page-visits`, `/booking`,
  `/subscribe`.
- Every section screenshot-gated desktop + mobile; no real send, number
  activation, or subscription performed; secrets masked after save.

## 2026-12-29 — Outreach UI complete: followups, inbox, pipeline, company, journey + A/B

### Added
- Followups: ranked hot board (search/level/min-score filters, every score
  factor explained with points, last event dated with its meaning, suggested
  next step, call / manual-WhatsApp / opportunity / company actions) and a
  channel-tasks panel (overdue/today/upcoming counts, channel+status filters
  with matching counts, ready text with copy, manual action link,
  complete-with-result / snooze presets+custom / cancel-with-reason).
- Inbox: intent filter chips with counts consistent with the list (legacy
  replies classified by the same definition), per-reply intent correction,
  DB saved replies (best match first, copy + insert into draft) with full
  CRUD manager (add/edit/enable-disable/delete), and link-reply-to-next-task
  (channel + due date, idempotent).
- Opportunities board: explained weighted forecast (per-stage value,
  probability, contribution table), cards always show value (or its absence),
  next step and follow-up date with overdue highlighting, inline next-step/
  date editing, move success feedback; meeting-booking panel (settings,
  weekly hours, public link copy, upcoming/past bookings, cancel).
- Company page: interest summary with explained factors + engagement/task/
  booking/call counts, log-a-call form, and a unified timeline (emails,
  replies, calls, WhatsApp, channel tasks, bookings, stage changes) with
  type filters and counts, open by default.
- Campaign journey builder: visual map, add/delete/duplicate/reorder by drag
  or move buttons, per-step trigger/channel/wait/exit rule, sector templates,
  hypothetical-company simulation, live Arabic validation that blocks saving
  (server `saveJourneyAction` enforces it too), legacy step shapes normalized
  (`ab`/`delayDays`/`script`). A/B per email step, OFF by default: split
  slider+number, variant B copy, A/B preview side by side; live per-step
  results with significance, suggested-winner alert, apply-winner button
  (force needs explicit confirmation), loser stops for future messages only.
- Surface tests `tests/outreach-ui-surface.test.ts` (6) gate the above.
  Safety unchanged: formula v5, limits, window, approval modes untouched;
  WhatsApp manual via wa.me until the owner enables a provider.

## 2026-12-29 — Design system v3: radical redesign (owner rejected the thin first pass)

### Changed
- One design system (`docs/DESIGN-SYSTEM.md`): tokens for color/spacing/
  type/shadow/radius/motion in `globals.css`; flat light surfaces, NX navy
  single accent, Tajawal, RTL, AA, 44px, visible focus, reduced motion.
  Grain/glow/gradient hero moments removed; legacy gradient classes now
  resolve to flat navy so parallel sections stay on-brand.
- Shell: sidebar three groups, one-line items, count badge next to its
  label, icon inset; solid 56px topbar; solid mobile bottom nav that
  never covers content (safe-area padding). Unified 22–24px page header.
- Home recomposed decision-first (needs-you list + pipeline value, 7-day
  divided KPI strip, five core KPIs, compact setup card at the end).
- Messages: one segmented view switch, collapsed explainer, solid-navy
  active lane, status reasons as readable blocks, labeled dates that
  never scramble in RTL. Campaigns: status tabs with counts, full-width
  list rows; create/edit form section descriptions + sticky save bar.
- Insights: flat funnel stage rows with conversion, divided KPI strips,
  NX chart palette, Latin `%`. Tasks: queue-health strip, lane segmented
  control, divided list rows. Social/search: segmented state tabs,
  collapsed explainers, grouped divided results.
- Login split brand panel (flat navy, real logo); unsubscribe and landing
  lead form on the same rhythm. Latin tabular digits everywhere; money
  units (`.money`) never split across lines.
- No sending logic, message formula, limits or approval behavior changed;
  component props kept stable for parallel sections.

## 2026-12-29 — Complete growth backend (owner: full completion, not partial)

### Added
- Additive migration `20261229120000_complete_growth_backend`: Notification,
  JourneyTask, SavedReply, BookingSettings/Booking, Subscriber/
  NurtureEnrollment, PageVisit, TriggerRule/TriggerEvent (explicit source:
  existing/manual/webhook — no live registry/tender data source),
  WebhookEndpoint/WebhookDelivery, ConnectorConfig (AES-256-GCM secrets),
  CallLog, WhatsAppOptIn/WhatsAppMessage/WhatsAppTemplate, plus additive
  columns (company trigger facts, EmailMessage.replyIntent, LandingLead
  consent/UTM).
- A/B two-proportion z-test significance + suggested winner + per-step live
  results + apply-winner (loser stops; existing messages untouched).
- Interest factors in Arabic, hot search/filters, in-platform notifications
  (hot/booking/trigger/deliverability) in the existing bell feed.
- Channel tasks (call/WhatsApp/LinkedIn) with due/snooze/complete/cancel and
  a unified stop rule; company summary service.
- Deliverability center: 7/30/90-day periods, 30-day daily trend, real
  SPF/DKIM/DMARC DNS checks with Arabic fix guidance, threshold alerts.
- SavedReply CRUD, reply-intent classification/correction, inbox intent
  search + counts, reply-to-next-task linking. Fixed inbox box filter hiding
  replies whose raw JSON lacked archive keys (AnyNull semantics).
- Pipeline stage moves with activity + explained weighted forecast; meeting
  booking (settings, public link, timezone slots, conflict prevention,
  reminder task, swappable CalendarSync demo adapter).
- Journey validation with Arabic error per problem, pure simulation,
  step add/remove/reorder/update with validate-before-save.
- Consented subscribers with double opt-in, page-visit UTM tracking linked
  to company/contact, separate nurture (confirmed only, exits on
  reply/booking/unsubscribe), conversion reports.
- Saudi trigger rules evaluated on existing/manual/webhook facts only,
  converting to task/opportunity; outgoing webhooks with delivery log,
  backoff retries and test send; Brevo/HubSpot/Zoho connectors (encrypted
  secrets, demo mode without keys, interested-only sync).
- Phone provider adapter (demo; live seam for the owner's SIP line) with
  CallLog on the timeline, outcome follow-ups, optional transcript/summary.
- WhatsApp provider layer: manual task + ready text + wa.me default;
  Meta WhatsApp Cloud API direct (primary, no intermediary subscription)
  and 360dialog alternative behind one interface, explicit opt-in, 24h
  window/template rules, template registry, signed Meta webhook for
  delivery states/inbound/opt-out. Default disabled — no subscription,
  number activation, or real sending without owner decision/credentials.
- Server actions (`actions/growth-complete.ts`), session admin API
  (`/api/growth/[...path]`), public booking/subscriber/page-visit APIs,
  WhatsApp webhook route, cron housekeeping (triggers/webhook retries/
  nurture/snoozed tasks/deliverability alert — none auto-send), MCP read
  tools + write tools gated by new owner permission `allowGrowthWrites`.
- Contracts for UI teams: `docs/COMPLETE-GROWTH-CONTRACTS.md`. Tests:
  217/217 (logic + DB integration against local test Postgres), typecheck
  clean. Formula v5, send limits/window, approval modes unchanged; A/B off
  by default; no new auto-send anywhere.
- Integration step for UI teams: add `/api/booking`, `/api/subscribers`,
  `/api/page-visits` to middleware PUBLIC_PATHS for the public pages.

## 2026-12-29 — Growth features (Brevo-inspired) + design system v2

### Added
- Journey A/B testing per email step (off by default, deterministic per
  opportunity, judged on reply then click; results panel on campaign page;
  additive `abVariant` column + migration).
- Interest score with hot-companies panel on follow-ups and one idempotent
  urgent follow-up task per hot company per day (task only, no auto-send).
- Multichannel journey steps (call/WhatsApp/LinkedIn create owner tasks with
  ready scripts; platform never sends on those channels), visual step map and
  sector templates in the journey editor.
- One human reply now stops automated chasing of the whole company; merged
  company timeline across opportunities/contacts.
- Deliverability center in Settings (30-day bounce/complaint thresholds above
  Resend domain records).
- Reply intent detection + Saudi saved replies (copy-only) in the inbox;
  weighted forecast + next action/follow-up date on the pipeline board.
- Landing-lead nurture task on capture; Saudi-trigger evaluation with signed
  incoming webhook (`/api/webhooks/incoming`), outgoing webhook helper, and
  read-only MCP tools `get_hot_companies` / `get_ab_results` /
  `get_deliverability`; click-to-call/WhatsApp link helpers as the single
  switch point for a future Saudi phone partner (deferred, documented).
- Design system v2: three-group information architecture (شغل اليوم / البيع /
  النمو والأدوات), design tokens and shared page rhythm, 1440px shell,
  unified PageHeader. Identity, Tajawal, RTL and live campaign formula/limits
  unchanged. Full detail: `docs/GROWTH-AND-DESIGN-2026-12-29.md`.
- Needs owner deploy from main in Coolify (migration runs on start); visual
  verdict is acceptance.

## 2026-12-28 — Bilingual email format: RTL/LTR sections, divider, link button

### Changed
- Owner: English must read LTR, Arabic RTL, separated by a divider line;
  the link must be a button, not a raw URL breaking the message; and the
  message should be shorter while keeping its standards.
- `plainTextToHtml` (the single preview/send choke point) now detects each
  paragraph's script: Arabic renders `dir=rtl`/right, English `dir=ltr`/left,
  one `<hr>` divider sits between language sections, and a link on its own
  line renders as a teal button («شوف النظام كامل / See the full system»)
  with the raw URL never shown as text. Inline URLs become a labelled link.
  The plain-text part keeps the real target (`label: url`) and `---` divider.
- Writing guide gained a canonical «تنسيق الرسالة واختصارها» section that
  reaches stored guides in-memory; campaign instructions and the daily
  07:00 run carry formula v5 (shortened fixed marketing text, ~26% shorter).
- All 30 waiting contractor messages were rewritten to the shortened text
  live and the 4 approved re-approved. Needs owner deploy from main for the
  rendering; visual verdict is acceptance.
- Owner then replaced the fixed closing with «ويسعدنا مكالمة قصيرة
  لإستعراض التفاصيل. شاكرين وقتكم، ونتشرف بخدمتكم» (English: “We would
  be glad to have a short call to walk through the details…”). Applied live
  to all 30 waiting messages (4 approved re-approved), campaign
  instructions, the daily 07:00 run and the writing guide.
- Owner then set the sentence before the link to «إذا حبيتوا الإطلاع على
  التفاصيل:» and the button label to «شاهد المميزات و التفاصيل» (English:
  “If you would like to view the details:” / “View features and details”).
  Applied live to all 30 waiting messages (4 approved re-approved),
  campaign instructions, the daily run, formula, guide and tests.
- Owner then replaced the website sentence with «نوفر موقع إلكتروني رسمي
  مدمج مع النظام و لوحة التحكم الذكية» (English: “We provide an official
  website integrated with the system and the smart dashboard.”). Applied
  live to all 30 waiting messages (4 approved re-approved), campaign
  instructions, the daily run, formula and guide.

## 2026-12-27 — Settings panels actually appear (RSC identity fix)

### Fixed
- After the mobile tab-strip fix deployed, «وقت الإرسال وحدوده» showed
  selected but scrolling down revealed nothing. Root cause: the settings
  page is a Server Component, so children reach the client shell as their
  rendered `<section data-section="…">` output with no `id` prop; the shell
  read `props.id`, got `""` for every panel, and hid ALL panels. Panel
  identity now resolves from `data-section` (section order as fallback) via
  `panel-id.ts`, with a behavioural test simulating the server→client
  boundary. Needs owner deploy from main; visual verdict is acceptance.

## 2026-12-27 — Settings tabs open on mobile

### Fixed
- «وقت الإرسال وحدوده» would not open on mobile: the tab strip scrolled
  horizontally with tabs hidden off-screen, and the desktop scroll-preserve
  delta landed the opened shorter panel off-screen so the tap looked dead.
  On mobile the strip now wraps (every tab reachable, two per row, not
  sticky) and activating a tab brings its panel under the topbar; desktop
  keeps the sticky strip and scroll preservation.

## 2026-12-27 — Activity image replaces the old campaign banner

### Fixed
- Approved contractor mail showed the old campaign default banner instead
  of the generated activity image. Live audit: 21 approved messages created
  2026-12-27 carried no media of their own and inherited the banner alone;
  others carried the activity image with the banner merged in behind it,
  because `effectiveEmailAssets` merged own media + campaign default media.
- Own media now REPLACES campaign default media in preview, send and
  test-send (one `effectiveEmailAssets` definition); campaign default media
  is only the fallback for a message with no media, and default attachments
  (brochure) still inherit. The live approved messages without media were
  given their activity-matched generated image and re-approved.

## 2026-12-27 — Exact journey-stop reason on held cards (Asas Projects)

### Fixed
- A held closing card said «وقفت المتابعة لأن العميل رد أو ارتدت الرسالة أو
  اشتكى أو ألغى الاشتراك» — the owner could not tell which event stopped
  it, although every event was already linked (reply webhook, bounce /
  complaint webhook, unsubscribe). Root cause: `stopJourney` received the
  exact reason but stored only the generic `journey_stopped` hold code.
  Asas Projects in fact stopped because its follow-up **bounced**
  2026-12-26 18:39 Riyadh (delivered 18:39, bounced seconds later); no
  reply, complaint or unsubscribe.
- Stops now store the exact kind — `journey_stopped_replied`,
  `_bounced`, `_complained`, `_unsubscribed`, `_suppressed` — from
  `stopJourney`, suppression holds and due-closing dispatch, and each card
  names that one event («وقفت المتابعة لأن رسالتنا ارتدت وما وصلت»).
  Every variant stays held, non-releasable, held-lane and bulk-excluded
  exactly like the generic code; unknown reasons stay generic and its
  label now honestly says the reason was not recorded.
- Migration `20261227120000_exact_journey_stop_reason` backfills legacy
  generic rows from the opportunity's actual events (complained, bounced,
  inbound reply, suppression reason). Display only; nothing is released,
  approved or sent.

## 2026-12-27 — Plain Saudi wording across every page

### Changed
- Approval choices renamed so they cannot be confused: «أنا أعتمد كل
  رسالة» (ManualApproval), «الذكاء الاصطناعي يعتمد ويرسل»
  (RestrictedAutoSend), «بحث بس، بدون رسائل» (ResearchOnly), asked as
  «من يقرر إن الرسالة تطلع؟». One copy source
  (`src/lib/campaign-mode-copy.ts`) feeds the campaign form, campaign page,
  settings and badges; a test bans the old look-alike labels on any screen.
- Every page section rewritten in plain human Saudi with no filler:
  navigation (الرئيسية، الرسائل، ردود العملاء، المتابعة والمواعيد،
  الأرقام والنتائج), home, campaigns, opportunities, companies, messages
  lanes («واقفة» and «رسالة أخيرة» unified), inbox warnings, follow-ups,
  settings sections, analytics, landing pages, TikTok and tasks. Meaning,
  numbers and warnings preserved; no behaviour change.

## 2026-12-27 — Claim-evidence gate + approval-basis labels (Alariaf incident)

### Fixed
- A draft told Al-Aryaf Arab Contracting "no official website located" while
  alariafco.com was live: the claim was inferred from an empty `website`
  field and a Muqawil profile. All 43 awaiting contractor drafts were
  audited against their companies' actual websites (37 HTTP 200, 1 HTTP 406
  bot-protection, 5 unreachable), dated website-check evidence was recorded
  on every company, and five false/unproven claims were corrected live
  (Alariaf rewritten from its verified site; Biar "site is live", MEP
  "under construction", TTAM "raw code", Arbrock "outdated look" removed).
  Nothing was approved or sent. See docs/CLAIM-EVIDENCE-AUDIT-2026-12-27.md.
- Settings implied every send needs the owner's approval while the actual
  approval basis is the campaign mode. Scheduling settings now state that
  basis explicitly (ManualApproval / RestrictedAutoSend / ResearchOnly),
  the master switch does not convert a manual campaign to automatic, bulk
  with approved-only off is labelled as the owner's preview-confirm click
  being the approval act, and the campaign page matches the campaign form
  on first drafts in RestrictedAutoSend.

### Added
- `src/lib/claim-evidence.ts` gate at approval (bulk inherits) and at send
  time (journey auto-send inherits): a no-website claim contradicted by a
  recorded website is rejected; a no-website claim without dated
  website-check evidence is rejected; website-defect claims need dated
  evidence from the company's own site; any personalised claim needs at
  least one dated http(s) evidence source. The writing guide now mandates
  recording that evidence before drafting.

## 2026-12-27 — «يحتاج اعتمادك» showed 0 while 43 drafts waited (NULL-hold lane bug)

### Fixed
- `queueLaneWhere` negated holds as `NOT (sendHoldReason IN (...) OR
  holdUntil > now)`. Under SQL three-valued logic that is NULL, not true,
  when both columns are NULL, so every ordinary unheld draft (the 43
  contractor first messages) vanished from «١ · يحتاج اعتمادك» while
  scheduled-later/held/sent stayed correct. Negation is now NULL-safe per
  column; the held lane's not-scheduled-later side likewise. The same
  pattern in Settings live-status (ready list + awaiting count) now reuses
  `queueLaneWhere("ready"/"awaiting")`. No message was approved or sent by
  this bug; the drafts were intact Drafts with no hold.
- Lane agreement test evaluator now implements SQL NULL semantics, so
  `queueLaneWhere` vs `classifyQueueLane` agreement is proven the way
  Postgres evaluates it.
- Bulk-send preview popup was useless in «يحتاج اعتمادك»: it counted all
  70 pending (43 unapproved + 26 scheduled closings + 1 held) and previewed
  0 eligible under the default «الدفعة للمعتمدة فقط». The preview button
  now lives in «٢ · معتمدة» labelled with the ready count; awaiting's door
  is «اعتماد كل الجاهزة» (itself hidden by the NULL bug above), and an
  empty preview with unapproved exclusions names that next step.

## 2026-12-27 — Timeline clarity, pagination everywhere, card previews, nav/typography/inbox

### Fixed
- Timeline «قادمة 0» vs 26 scheduled-later closings: manual reminders and
  automated journey messages are now separate named groups; scheduled-later
  counted via `queueLaneWhere` in live-panel scope (Active unpaused only),
  split closings/deferred, unstamped warned, frozen excluded. Schedule tab
  badge aligned to `ACTIVE_STATUSES` (OnHold parity).
- Pagination: timeline (4 lists), retarget + journey-due, unified queue +
  frozen counter, campaigns, landing pages + leads, TikTok, tasks +
  operations log, suppression list. `Pagination` `paramName` for multi-list
  pages; stale pages clamp. Audit in `docs/TIMELINE-PAGINATION-AUDIT-2026-12-27.md`
  (board/detail sub-list pagination deferred there, not claimed done).

### Added
- «معاينة آخر رسالة / القادمة» on follow-up, retarget and journey-due cards
  (exact recipient view, fetched only for the rendered page).
- Inbox triage strip with open-scope class counts, exact received times.

### Changed
- Nav order = daily decision flow (followups promoted to primary); sidebar
  15px primary type, focus rings, aria-current; mobile tabs reordered.
- Arabic typography: no negative letter-spacing (connected script),
  heading line-height, pretty wrap, bidi isolation.

## 2026-12-26 — Deep paused/frozen audit: every surface, state matrix, counters

### Fixed
- Three-scope audit (surfaces / campaign state matrix / counters-labels)
  after the unified-queue fix. Frozen work no longer leaks as live work:
  notifications bell (drafts, imminent sends, due follow-ups), nav badges,
  dashboard counts, retarget section, schedule/timeline, campaign contacts
  table, journey next-step («الحملة موقوفة — كل شيء مجمّد», no due date),
  messages page (frozen badge, actions hidden, bulk-approve scope), MCP
  scheduled actions + pending follow-ups, live-status tiles labelled
  «مجمّدة» for a paused campaign, campaign banner counts ALL frozen work.
- Frozen counter now covers drafts/held/scheduled-later closings too and
  groups by campaign id; queue badge includes time-due steps (badge =
  list); queue filters frozen work at the query so a paused backlog cannot
  crowd active work out of the capped list.
- Send-gate holes closed: re-approving Sent/Bounced/Queued mail refused;
  drafts inherit their opportunity's campaign (no orphaning into sendable
  no-campaign mail); campaign deletion refuses while pending work exists;
  `journey_stopped` holds never expire on a stale due date and editing a
  draft no longer un-holds it; ResearchOnly creates/approves/sends nothing
  (drafts, journey due/events, bulk send); due closings respect
  `followupEnabled`; release/reject/defer frozen while paused; MCP send
  respects automated controls; test-send refused for frozen campaigns;
  send claim is atomic (CAS) against double-send; dispatch no longer
  head-of-line blocks behind paused campaigns nor stamps retries
  `campaign_paused`.
- Tests: `tests/paused-audit-2026-12-26.test.ts` (142 passing). Deferred,
  documented in `docs/PAUSED-FROZEN-AUDIT-2026-12-26.md`: resume
  rescheduling still covers pending journey actions (approved/closing/
  retry keep dates, bounded by caps/spacing), label-definition unification
  («مُرسلة» variants), bare-date labelling outside message cards.
  Nothing sent; insurance untouched.

## 2026-12-26 — Paused campaigns leave the unified queue (owner screenshot)

### Fixed
- **Paused insurance steps topped the unified queue with a planned
  «الأحد 09:00»**, reading as if they would send Sunday. They never would
  (the engine skips paused campaigns and send-time eligibility refuses
  them), but the queue computed a planned date for frozen work. The
  unified queue is an execution queue: paused/stopped campaigns are now
  excluded entirely — journey steps, approved messages, retries, and the
  tab badge count use the same exclusion, so badge and list agree. Frozen
  steps remain visible on their campaign/opportunity pages as held by the
  pause, with no send date until resume reschedules them from the resume
  moment. A «مجمّدة: N في حملات موقوفة» counter above the queue opens the
  frozen rows grouped by campaign — no dates, no send actions — so hidden
  never means lost. Queue intro/empty state say so explicitly.
- Tests: `tests/unified-queue-paused.test.ts`. Nothing sent; insurance
  untouched.

## 2026-12-26 — Message cards: labeled lifecycle dates (owner screenshot)

### Fixed
- **A bare «8 days ago» next to the recipient read as the send date** when it
  was the draft-creation date; the actual send time sat unlabeled in the
  pipeline below. Message cards (queue + email-journey panel) now carry a
  labeled dates strip (`src/lib/message-card-dates.ts` +
  `MessageDates`): the date that matters for the current state leads and is
  emphasised — «أُرسلت» for sent mail, «تستحق الإرسال» for a future closing,
  «أُنشئت المسودة» for a draft — followed by every other lifecycle date
  named (created / last edit / approved / due / sent / delivered / first
  opened / first clicked / bounced), each with the exact Riyadh datetime and
  an Arabic relative label. No unlabeled date remains on a message card;
  delivery-event chips show exact datetimes instead of relative times.
- **Journey position on every card** (owner, same day): «الرسالة N من M ·
  الأولى/متابعة/ختامية» for this opportunity in this campaign, «أُرسلت حتى
  الآن X من M», and the steps remaining after it by name, with progress
  dots. Totals vary per opportunity/campaign: clicked/opened/no-open are
  alternative branches of one follow-up slot, pending journey actions and
  pre-written held closings count as remaining, a stopped journey shows no
  remaining steps. (`src/lib/message-journey-position.ts`)
- Tests: `tests/message-card-dates.test.ts` (dates + journey position).
  Nothing sent; insurance untouched.

### Documentation audit (owner: is every change documented as it happens?)
- Audited merged PRs #13–#34 against this changelog: nearly every change was
  documented in the same change. Two gaps found and backfilled below:
  PR #29 had no entry, and PR #33's entry was deleted by its own revert
  (PR #34). `docs/README.md` index was stale and linked a missing
  `CLAUDE.md`; index completed and the documentation rule + checklist now
  live there. `docs/FEATURES.md` Messages section rewritten to the current
  lane model.

## 2026-12-26 — Visual identity PR #33 reverted at owner direction

- Reverted the Signal Swiss visual identity (PR #33) in full and restored
  the prior design exactly. Functional fixes from PR #31 and PR #32 are
  retained untouched.
- No new visual identity is applied until the owner approves a tryable
  concept first. Nothing sent; insurance untouched.

## 2026-12-26 — Visual identity from ui-ux-pro-max (PR #33, reverted same day)

- Applied a new Signal Swiss visual identity generated with the
  ui-ux-pro-max design system across the platform. The owner rejected it on
  sight before deploying and directed a revert; PR #34 restored the prior
  design exactly (entry above). Recorded here because the revert deleted
  this entry along with the design — history stays complete.

## 2026-12-26 — Audit follow-up: decision counts and labels tell the truth

- Held / needs-decision counts use the held lane only; future
  scheduled-later closings no longer inflate «يحتاج قرارك».
- Unstamped closings counted by query, not from a truncated list.
- Next-five labels are honest: draft-producing steps say so; scheduled-later
  only claims auto-send for generated Draft closings in RestrictedAutoSend
  with the master switch on.
- Daily/hourly caps and spacing count DISPATCHED (incl. Bounced/Complained).
- publish_landing_page now checks the landing guide gate;
  get_writing_guidelines refuses unknown campaignId instead of recording
  a receipt for a phantom campaign.
- Weekly/stat sent links land on campaignId=__all__ scope.
- Nothing sent; insurance untouched.

## 2026-12-26 — Professional redo: lane truth, tabs, ui-ux-pro-max properly run

### Fixed
- Single lane definition `queueLaneWhere()` shared by messages, settings
  live-status and nav badge; behavioural test proves agreement with
  `classifyQueueLane` on every row shape (caught expired journey_stopped
  holds misclassified as held). Settings scope is Active unpaused
  campaigns, labelled, and its scheduled-later link lands on exactly that
  scope (`__active__`). Unstamped closings counted/linked/warned, never
  given a fake planned time. Nav badge counts decision-now only.
- Settings tabs: complete APG pattern (tabpanel, roving tabindex,
  RTL arrows, Home/End), scroll preserved by strip offset, hash is state
  not an anchor, sticky exactly under the topbar.

### Added
- ui-ux-pro-max skill actually run (sandboxed, no network): design-system
  + UX + Next.js + RTL searches; adopted rules mapped onto NX identity,
  generated palette/font/GSAP/bento rejected with reasons.
  See docs/UI-UX-PRO-MAX.md.
- Approved activity-image registry (owner approves per activity in
  Settings; MCP `list_activity_images` serves approved only).
- Per-campaign guide read gate with instruction fingerprint.
- One outreach door strip on messages/followups/inbox.
- One sent vocabulary (lane / dispatched / engaged status sets).
- Nothing sent; insurance untouched.

## 2026-12-26 — Scheduled-later cards: preview only (PR #29, backfilled)

### Fixed
- Scheduled-later closing cards showed edit/reject actions and red
  «محجوبة حتى يحين موعدها» copy, implying a decision was needed now.
  Cards are now preview-only with an explicit «ليست مستحقة الآن · تستحق
  [date] · لا إجراء منك الآن» label; edit/reject/defer/approve actions are
  hidden until due. (Entry backfilled 2026-12-26 documentation audit; the
  change itself shipped in PR #29 with docs/JOURNEY-SENDING-RULES.md updated
  but no changelog entry.)

## 2026-12-26 — Settings next-order truth + tabs scroll + UI/UX Pro Max

### Fixed
- Settings «التالي بالترتيب» now uses the same definition as the
  `scheduled_later` lane (closings included, approved-but-held and
  stopped-campaign steps excluded), scope labelled, full lane linked.
- Settings tabs preserve scroll position (removed scroll-to-top on switch).

### Changed
- ui-ux-pro-max rules applied inside NX identity: tab semantics, sticky
  settings nav, cursor/touch-action, Arabic line-height, hover only on
  fine pointers. See docs/UI-UX-PRO-MAX.md. Nothing sent.

## 2026-12-26 — Settings/knowledge P0 fixes from audit

### Fixed
- Landing guide now persists (`landingGuidelines` column + migration).
- Readiness/health panel renders inside setup section (was permanently hidden).
- Stale closing-approval copy corrected to auto-send at due.
- MCP cannot write resendSettings; partial JSON settings merge instead of wiping.
- Email media URL/caption escaped, https only.
- Settings hash deep links switch sections; campaign brief label renamed.
- Image library relabelled «المستعملة» until an approval registry exists (deferred).

## 2026-12-26 — Comprehensive UX audit round (web/mobile, counters, settings, knowledge)

### Added
- Weekly result card on command center (interested replies, meetings, won
  first; sent/opened/clicked second, last 7 days, each number linked).
- Approved activity-image library in Settings (images actually used in
  messages, with use counts; new activity image shown to owner first).
- CI workflow: tests + typecheck + full build on every PR.

### Changed
- Daily nav reduced to six doors + settings; TikTok and landing pages move
  behind More.
- Messages nav badge counts decision-ready drafts only; scheduled-later
  closings no longer inflate it.
- Nothing sent; insurance untouched.

## 2026-12-26 — Platform critique + owner message approach in guide

### Changed
- Frank holistic critique documented in `docs/PLATFORM-CRITIQUE-2026-12-26.md`
  (strengths, defects, deferred recommendations named as deferred).
- Owner-approved message approach (actual documented client situation + cost
  scene, polite, full Arabic then full English, activity-matched image, UTM
  link, compliance/tenders separate, no price, journey angles) added to the
  central message guide and appended in-memory when the stored guide predates
  it, so any AI agent gets it via MCP `get_writing_guidelines` on first use.
- Campaign form: extraInstructions renamed «نهج صياغة رسائل هذه الحملة»
  with explanation and example.
- Queue side lanes (held/ungenerated/failed) hide at zero.
- Nothing sent; insurance untouched.

## 2026-12-26 — Full automation: auto-closing + stop/restart semantics

### Changed
- **Closings auto-send at due** (owner: everything automated). A due
  `closing_held` draft in an Active RestrictedAutoSend campaign is
  system-approved and sent by the worker if no reply/bounce/complaint/
  suppression; window/caps/spacing/cooldown still apply. No owner approval.
- **Stopping a campaign stops everything campaign-related:** sending,
  approval, drafts (journey included), content generation, search-add,
  research task creation/claiming, and journey step preparation. Tracking
  of sent mail still records. Restart reschedules all pending work from
  the resume moment preserving order/intervals (no >7-day human-review
  diversion) and re-derives opened/clicked steps missed while stopped.
  Nothing sent by this change; insurance remains paused/untouched.

## 2026-12-26 — Closings in «مجدولة لاحقاً»

### Changed
- **Held closings moved out of the decision lane.** A closing/deferred draft
  not yet due now sits in a «مجدولة لاحقاً» queue lane ordered by due date,
  card showing its due date and «عندها تحتاج اعتمادك، لا ترسل آلياً», with
  no release/approve action until due. Once due it becomes a held decision
  item; it never auto-sends. Migration stamps unstamped pre-written closings
  with due = latest prior sent message + 7 days. Engine-fired closings are
  created already due (sequencing waited first), removing a double wait.
  Nothing approved or sent by this change.

## 2026-12-26 — Queue default, bulk approve, journey next step, limit labels

### Added
- **Queue opens on the active contractors campaign.** With no
  `?campaignId=`, `/messages` filters to the Active contractors campaign
  («الافتراضي عند فتح الطابور») instead of «كل الحملات»; all campaigns is
  now the explicit `__all__` picker choice, and the campaigns overview
  stays unfiltered. No active contractors campaign → falls back to all.
  (`src/lib/queue-default.ts`)
- **Bulk approve ready drafts** («اعتماد كل الجاهزة (N)») in the
  «١ · يحتاج اعتمادك» lane, scoped to the current campaign filter with a
  confirm stating scope and exclusions. Only generated, non-held drafts
  are approved (`selectBulkApprovable`): held/closing/deferred,
  ungenerated, and stopped or research-only campaign drafts are excluded
  and reported by reason — a stopped campaign (insurance) is untouched
  even under «كل الحملات». Approve only; dispatch still follows the
  standing schedule (days/window, caps, spacing, cooldown). Nothing sent
  by this change.
- **Journey next-step clarity** on company and opportunity pages: one
  next step derived from actual emails + scheduled journey actions, with
  «الموعد» (due moment when one exists) and «الشرط» (trigger/block
  condition) chips. (`src/lib/journey-next-step.ts`)

### Changed
- **Campaign settings labels no longer conflate the two limits:**
  «الحد اليومي للإرسال لهالحملة (رسالة/يوم)» (enforced send cap) vs
  «شركات البحث في كل جولة تشغيل (companiesPerRun)» (Claude research
  instruction, not a send limit), explained in the form, scheduling
  section, and campaign settings summary.

## 2026-12-26 — Queue tabs simplified + approval mode explained (owner confusion)

### Changed
- **Six mutually exclusive queue tabs, no overlap.** The composite
  «يحتاج قرارك» lane (which double-counted awaiting + held) is removed.
  Tabs are now the message flow: ١ يحتاج اعتمادك ← ٢ معتمدة، ترسل آلياً
  ← ٣ مُرسلة, plus side states محجوبة لموعدها / ناقصها محتوى /
  مرتدة/فاشلة. Every message is in exactly one tab; a flow strip on the
  page says so. Legacy `?lane=decision` links land on awaiting. Duplicate
  summary chips removed.
- **Approval vs auto-send is a campaign setting, now asked plainly.**
  Campaign create/edit asks «من يعتمد الإرسال في هذه الحملة؟» as three
  explained radio cards (اعتمادك قبل الإرسال = ManualApproval, إرسال آلي
  مقيّد = RestrictedAutoSend, بحث فقط = ResearchOnly) instead of a vague
  «وضع التشغيل» select. No behaviour change: the mode already lived in
  campaign settings, not code; only its presentation was unclear.
  Insurance campaign untouched; nothing sent.

## 2026-12-25 — Exceptional owner send path removed (owner decision)

### Removed
- **Exceptional send path (PR #18) removed entirely at the owner's explicit
  order.** The owner declined a deploy for exceptional sending and directed
  that sending follow platform rules only; PR #18 had already merged before
  the mobile fixes (PR #19/#20), so it rode along in the deployed build
  without ever being used — nothing was sent exceptionally. The
  `exceptionalOwnerSend` flag, its MCP exposure on `send_approved_email`,
  the bypass logic in `campaign-gates.ts`, the audit event and its tests
  are deleted. Approved mail now sends only inside the standing schedule
  (send days/window, hourly/daily caps, spacing, cooldown, suppression and
  every other gate unchanged). The 27 approved contractors follow-ups are
  unaffected and still dispatch automatically under normal rules on Sunday
  2026-12-27 from 10:00 Riyadh. Insurance campaign untouched; nothing sent.
  No extra deploy requested now — removal takes effect with the next deploy.

## 2026-12-25 — Mobile UX round 2 (all-routes audit P0s)

### Fixed
- Notification panel anchors inside the viewport in RTL on mobile;
  test-send and inbox reclassify rows stack instead of overflowing dialogs;
  company-card actions visible on touch (were hover-only); StatCard money
  values wrap at a smaller mobile size; email pipeline is a 4-column grid
  with short times and open/click counts.

## 2026-12-25 — Mobile UX audit fixes (owner screenshots)

### Fixed
- **Queue filters/cards on mobile:** decision-lane chips are a 2-column grid
  (no cut chips), view tabs stack, message cards stack vertically with
  wrapping hold badges and start-aligned actions — the held badge no longer
  overflows the card in RTL.
- **Needs-decision deep link:** «افتح يحتاج قرارك» now opens the lane that
  actually holds the decisions (held vs awaiting), not the empty awaiting lane.
- **Sales path clarity:** stage / bar / count in fixed columns with an
  explanation line; zero stages read as zero.
- **Platform-wide mobile safeguards:** long strings wrap anywhere, 16px
  inputs prevent iOS focus zoom, cards `min-w-0` with tighter mobile padding,
  bottom-nav labels truncate, board columns fit the viewport, live-status
  next list and blocker button stack on mobile.
- Tests: `tests/mobile-ux.test.ts`. Nothing sent; insurance untouched.
  Owner deploy in Coolify + visual verdict pending.

## 2026-12-25 — Build fix: form action must return void

### Fixed
- **Coolify deploy failed at `npm run build` (commit 3605aec, PR #16).**
  Passing `sendEmailAction` directly to `<form action>` fixed RSC
  serialization but broke type checking: it returns a result object for
  client callers, while React form actions must return `void | Promise<void>`
  (TS2322 in unified-queue.tsx). Added `sendEmailFormAction(): Promise<void>`
  server-action wrapper and used it in the queue; feedback still via flash +
  revalidation. Tests 78/78.

## 2026-12-25 — Followups load error, third fix (approved-row form action)

### Fixed
- **«تعذّر تحميل المتابعات والجدولة» persisted after PR #15.** Live data
  proved PR #15's backend logic was running (`get_journey_actions`:
  timeDue 0, was 44 paused-insurance steps), so the remaining throw was at
  render: the approved/retry row in the unified queue wrapped
  `sendEmailAction` in an inline async function inside a server component.
  That wrapper is not a server action; RSC serialization threw whenever an
  approved/retry row existed (27 approved contractors) and the route error
  boundary replaced the page — section isolation could not catch it because
  serialization happens after the section returns its JSX. The server action
  is now passed directly, like every other form in the queue. Insurance
  untouched, nothing sent.
- Tests: `tests/followups-load.test.ts` (1 new, guards the inline wrapper).

## 2026-12-25 — Followups/scheduling load error, second fix (owner screenshot)

### Fixed
- **«تعذّر تحميل المتابعات والجدولة» recurred after PR #13** with new data
  (27 approved contractors scheduled Sunday, 99+ badge). Remaining causes:
  `getJourneyDue` surfaced due steps from paused campaigns (44 steps from
  the paused insurance campaign alone, with send-now buttons) — due steps
  now only come from Active, unpaused, followup-enabled campaigns and
  reappear on resume; pending scheduled actions of a stopped campaign stay
  visible with the paused reason but lose the send-now button.
  `countRetargetAttention` loaded full email bodies for 300 opportunities
  on every /followups load for a tab badge — slim field selects in badge
  and retarget section. The page awaited counts, live panel and tab
  section sequentially — now concurrent. Every source inside the unified
  queue and live status degrades independently instead of killing its
  section. Invalid dates are ignored in `plannedSendAt` and guarded in
  date formatting so they can never crash render.
- Approved messages unchanged: still listed in the unified queue (take
  100) with planned Sunday opening; held closings still first, held.
  Insurance campaign untouched — its pending actions remain pending/paused,
  nothing sent.
- Tests: `tests/followups-load.test.ts` (6 new).

## 2026-12-24 — Post-deploy fix: followups page, mobile, companies vs opportunities clarity

### Fixed
- **/followups errored entirely in production**: `getJourneyDue` ran one
  inbound-count query per active opportunity plus one step-fired query per
  step (N+1 over up to 500 opportunities, full email bodies loaded), on top
  of the live-status and unified-queue query sets — the page timed out.
  Inbound counts are now one `groupBy`, step-fired reads already-loaded
  emails, and only needed email fields are selected. Each followups section
  now fails independently with an Arabic notice instead of taking the page
  down; tab counts degrade to 0 on error.
- **Mobile**: no horizontal overflow (overflow-x clip guard), filter forms
  stack as a 2-column grid on phones (search full width), bucket/view tabs
  scroll horizontally at 44px, dialogs inset from screen edges with 44px
  close, email pipeline stages flex instead of fixed 356px, asset editor
  rows wrap, bulk bar sits above the bottom nav, hover-only card actions
  visible on touch, inputs 16px on mobile (no iOS zoom), header wordmark
  hides on narrow screens, badge cap renders `99+` LTR with readable size.
- **Companies vs opportunities clarity** (no data merge): company = entity,
  opportunity = one sales pursuit of a company in a campaign/product. Nav
  «فرص البيع» with hints, page subtitles and empty states explain the
  difference, company tab «فرص بيع هذه الشركة», qualification wording no
  longer says the company becomes an opportunity.

## 2026-12-24 — UX Wave 7: generalize the standard (44px / AA / labels / tabs / route states / mobile)

### Changed
- **44px everywhere**: Field labels auto-linked (`htmlFor`) across all
  usages; remaining small inputs/selects/buttons/pagination raised to 44px;
  checkbox/radio rows are 44px targets.
- **AA small text**: 10/11px text raised to 12px platform-wide, muted
  opacity removed, emerald/amber/sky small-text shades darkened to
  contrast-verified AA values.
- **Semantic tabs** (tablist/tab/tabpanel, keyboard, aria) and
  `aria-current` on URL/filter tabs.
- **Loading/error state per route** for every app segment plus public
  routes; toaster clears the mobile bottom bar; reduced-motion fully
  respected (shimmer/entry animations off).

## 2026-12-24 — UX Wave 6: complete pages (landing gate/leads, social scheduled/failed, inbox triage, company next step, campaign readiness, templates/lessons, shell/public)

### Added
- **Landing publish gate + lead capture**: template/placeholder content and
  the template WhatsApp number can never go public (UI or MCP); published
  pages carry a lead form (honeypot/dedupe) storing leads with in-platform
  notification, conversion %, SEO editor, duplicate, search, copy link /
  copy Claude request with id, canonical/OG, absolute public title, public
  404/error, deduped bot-guarded view counting.
- **Social scheduled/failed tabs** with failure reason, retry, and
  cancel-schedule; future-scheduled is never publishable (double-publish
  guard); privacy defaults private; honest platform/manual-published labels.
- **Inbox done/reclassify/search**; threads merged into the inbox (redirect,
  data preserved).
- **Company next-step strip** by state with deduped actions, add-email CTA,
  archived/stopped warning, inbound sender+preview+action rows.
- **Campaign readiness** live checklist + save-draft/activate, validation,
  campaign-filtered briefing, exact counts/money, unified qualification
  default.
- **Templates/lessons editor** in Settings; unified nav source, dead
  mobile-nav removed, logout confirm, light login/unsubscribe with real
  logo, show-password, deep-link query preserved, unsubscribe undo/scope.

## 2026-12-24 — UX Wave 5: permissions, health, action safety

### Added
- **MCP permission guard**: scheduling limits, campaign mode/status, and
  journey rules are owner-only by default, toggleable in Settings, enforced
  server-side before any MCP handler runs, and audit-logged; MCP cannot
  grant itself permissions. Masked token display, rotation guidance, last
  MCP activity, and the guard log in Settings.
- **Readiness/health panel**: 11 real checks (DB, Resend, domain, From,
  webhook, last event, inbound, scheduler heartbeat, MCP, R2, TikTok), each
  ok/missing/failed with «وش تسوي؟» and checked-at time.
- **Owner alert** when the health auto-stop (wired since Wave 2, default
  OFF) is actively stopping sends.
- **Suspend undo** on the opportunity page; draft-created flash now links
  straight to the draft.

### Changed
- Confirm-before-destructive across social delete/disconnect, guide
  delete/restore, landing publish/delete, bulk archive (count + page
  scope), retarget launch (count + recent-contact/journey-due exclusions,
  also enforced server-side), and suspend; flash feedback on saves.
- Inbox: no reply button for stop-requests or auto-replies — warning only.

## 2026-12-24 — UX Wave 4: numbers trust (metric layer, outcome capture, task recovery, unified search)

### Added
- **Metric definition layer + dictionary in the UI**: every headline number
  defined once (scope/denominator) with a link that reproduces it; funnel
  stages, qualified, and both win rates share one implementation.
- **Won/lost capture everywhere**: board drag, keyboard/touch move select,
  quick-status ladder, edit form, archive-as-lost, and MCP all require deal
  value (Won) or a listed reason (Lost), enforced server-side.
- **Task recovery**: true counts, URL lanes incl. a failed lane with retry,
  stuck-task recovery, and a queue-health panel (oldest wait, stuck count).
- **Unified search**: ⌘K and /search share one service and groups
  (incl. landing, social, tasks, settings), honest scope, and a failure
  state distinct from no results.

### Changed
- Card links reproduce their numbers (stage/awaiting/followup/status
  filters); capped lists say «عرض/آخر N من M» or show true totals; exact
  money instead of rounded `k`; revenue labelled contract value.

## 2026-12-24 — UX Wave 3: unified queue, resume preview, URL tabs

### Added
- **Unified queue** at `/followups?tab=queue`: scheduled steps, due time
  steps, approved messages, and temporary-failure retries in one ordered
  list (held decision steps first), planned times + Arabic defer reasons,
  run-now/defer/cancel/release/send-now row actions.
- **Resume preview** before confirming any resume (list toggle, campaign
  page, paused banner): rescheduled span + first assignments, overdue to
  human review, approved/draft/template fate.
- **URL tabs with counts** in Followups, Insights, and campaign detail;
  only the active panel renders and deep links land on the right tab.

### Changed
- Messages' duplicate scheduled list removed — `?view=scheduled` redirects
  to the unified queue, the one home for scheduled work. Legacy
  `/schedule`, `/retarget`, `/funnel`, `/analytics` redirect to their tabs.

## 2026-12-24 — UX Wave 2: «وش يصير الآن؟» + scheduling settings & inheritance

### Added
- **Live status panel** in Settings, campaign detail, and Followups: plain
  Arabic state sentence, next message + planned time, sent today/hour vs
  caps, window state + flip time, scheduled/held/needs-decision/approved/
  draft counts, scheduler heartbeat, blocker + fix button, next 5 with
  defer reasons.
- **Scheduling settings section**: master auto-send switch, send days
  (Sun–Thu default), window, global/campaign daily + hourly caps, spacing,
  cooldown, approved auto-dispatch (since-gated), retries with backoff,
  journey caps, overdue-review days, reply/protection behaviour, optional
  health auto-stop (default off), bulk rules — each labelled in plain Arabic
  with its default, and the send-time equation displayed.
- **Campaign inheritance** (`schedulingOverrides` + migration): per-field
  «يرث العام / مخصص» with effective value shown in form and campaign page.

### Changed
- Eligibility enforces days/window/effective caps/cooldown for every send;
  master switch + spacing gate automated paths only. Bulk defaults to
  approved-only, one-per-company, batch from settings. Temporary provider
  failures schedule bounded retries. Instruction-only limits (companies/run,
  research depth, min qualification) labelled honestly as Claude instructions.

## 2026-12-24 — UX Wave 1: queue decision-lane pilot (light, real logo, 44px)

### Added
- **Decision lanes** in the messages queue (awaiting approval / ready /
  held-decision / ungenerated / failed-bounced / sent) with agreeing
  counts, URL state, compact snippet rows, and in-row editor, reject
  (confirmed + audited), defer-3-days, hold-release, and failed retry.
  Approve/send only offered when the engine would accept; otherwise the
  Arabic block reason shows.
- **Bulk preview** before approve+send: included companies (≤20) and
  excluded counts with Arabic reasons, replacing blind `confirm()`.

### Changed
- **Light theme default** (dark optional; toggle uses `resolvedTheme`).
- **Real NX logo** (`public/nx-logo.png` as-is) in sidebar/topbar/mobile
  nav/login/404/unsubscribe + favicon; invented Radar mark removed.
- **44px primitives** (Button/Input/Select) and 44px targets + labelled
  fields in queue/sidebar (sticky)/topbar/login; AA-muted text.
- `docs/UX-WAVES.md`: Wave 1 done, owner visual verdict pending; Wave 7
  generalization deferred until that verdict.

## 2026-12-24 — UX Wave 0: truth fixes

### Fixed
- **Held closings are releasable and expire into a decision**: a
  `closing_held` draft whose due date passed is no longer held forever;
  `closing_held`/`human_review_overdue` can be released from the queue
  (back to Draft, never auto-sent); `journey_stopped` stays unreleasable.
  Hold badge now wins over «جاهزة للإرسال» and reasons render in Arabic.
- **`followupEnabled` enforced** in the journey engine (event/due/manual).
- **Unified resume**: edit form, MCP upsert, status toggle, and switching
  `sendingPaused` off all run the same resume rescheduling, only on full
  unblock (Active + switch off).
- **Scheduler/window copy truth**: internal journey worker every minute
  24/7; send window enforced in Asia/Riyadh, not a preference.
- **Global daily limit 0 stays 0** (sending off) instead of resetting to 20.
- **Metric labels tell the truth**: «ردّ ← اجتماع» (was «ردّ ← فوز»),
  win rates labelled by denominator, qualified labelled by definition,
  run-path qualified count fixed, Meeting/Quote included in
  contacted/replied.
- **Opportunity board/edit**: all nine statuses (Meeting/Quote/OnHold no
  longer displayed as «جديدة» or unselectable in edit).
- Wave tracking in `docs/UX-WAVES.md` (Waves 2–7 deferred, documented).

## 2026-12-24 — Journey sequencing, holds, stop/resume rescheduling

### Fixed
- **Step sequencing**: closing (`no_reply`) steps are due only after a prior
  step was sent + delay from its `sentAt`; 48h cooldown between sends to the
  same company enforced in eligibility.
- **Held closing drafts** (`closing_held` + `holdUntil`, backfilled);
  bulk send excludes held, never auto-approves held/closing, one message
  per company per batch.
- **Reply/bounce/complaint/unsubscribe** hold pending drafts/approved and
  stop the journey (unsubscribe included).
- **Send window enforced** in Asia/Riyadh; daily caps from Riyadh midnight.
- **Stopped campaign** scheduled actions show «محتجزة بسبب إيقاف الحملة»
  (no countdown/run-now); resume reschedules from the resume moment with
  daily cap + window distribution, >7d overdue to human review; cron capped
  at 20/minute.
- **Delivery status rank** never downgrades; `openedAt/clickedAt/bouncedAt`
  recorded. Approval checks held/invalid/suppressed; Failed retry path.
- Migration `20261224170000_journey_sequencing_holds`; rules documented in
  `docs/JOURNEY-SENDING-RULES.md` (incl. current live state; resume preview
  screen and Prisma-level unique deferred, documented as deferred).

## 2026-12-24 — Campaign gates (send / stop / resume) + expert review

### Fixed
- **Ungenerated template drafts can never be sent.** New
  `EmailMessage.contentGenerated` flag (+ `sendHoldReason`); placeholder
  drafts are backfilled as not generated by migration
  `20261224160000_campaign_gates`, approval of ungenerated content is void,
  and the send gate re-checks approved + generated + campaign active + not
  suppressed at send time, recording the hold reason and an audit entry.
- **Stopping a campaign stops everything**: draft creation, content
  generation/editing, approval, company search-add, new opportunities, and
  task queueing are rejected in the service layer (`campaign_stopped`), so
  UI and MCP behave identically. The follow-up engine's open/click path now
  skips stopped campaigns like the scheduled path already did, and stopped
  campaigns no longer appear under «ما سيرسله المحرك تالياً».
- **Resume never burst-sends**: bulk send excludes templates (held as
  `content_not_generated`); stop/resume are audited with the resume-queue
  composition.

### Added
- `src/lib/services/campaign-gates.ts` — pure gate decision layer with
  `tests/campaign-gates.test.ts` (5 tests, `npx tsx --test`).
- `docs/EXPERT-REVIEW-2026-12-24.md` — NX Engineering Core expert-by-expert
  review (all experts except cybersecurity, deferred by owner decision).

## 2026-12-16 — Filters + search on the campaign contacts table

### Added
- The "جهات الحملة" mission-control table/cards now has quick **filter chips** (الكل · ردّوا ·
  بانتظار الرد · بلا بريد) with live counts, plus a **search by company name** — so a campaign
  with many contacts (e.g. 72) is instantly focusable on who replied, who's awaiting a reply,
  or who's blocked with no email. The list area scrolls under a sticky filter bar.

## 2026-12-16 — "بلا بريد" flag on the campaign contacts table

### Added
- The "جهات الحملة" table/cards now flag opportunities whose company has **no email** with a
  **"بلا بريد"** badge in the next-send column — so you immediately see which contacts are
  stuck pending data enrichment before any automated email can go out (addressing the
  incomplete-profiles pain).

## 2026-12-16 — Customer replies on the opportunity page

### Added
- A prominent **"ردود العميل" card** on the opportunity page: the customer's inbound
  replies with their **content (sanitised), classification badge (مهتم / طلب إيقاف / رد آلي
  / يحتاج مراجعة) and a one-click ردّ** — so you read and act on a reply where you manage the
  opportunity, without opening the inbox. Completes the opportunity 360°.

## 2026-12-16 — Rounds breakdown shows only rounds with activity

### Fixed
- **Campaign rounds breakdown no longer reads as all-zeros.** Briefings (= rounds) are
  global, so a campaign that ran in older rounds would show 0s in the most recent rounds
  while the funnel showed the real totals (the live IBP campaign ran in round 13 of 27).
  The breakdown now lists only **rounds that actually had activity** for the scope (labels
  keep their true round numbers), and the "جولة مكتملة" counter reflects rounds-with-activity
  — so the numbers reconcile with the funnel and the mission-control table.

## 2026-12-16 — Campaign contacts: mobile card view

### Changed
- The campaign "جهات الحملة" mission-control view is now **responsive**: a table on desktop,
  and a **stack of clean cards on mobile** (company + status + round + a 3-up funnel
  مُرسل/فُتح/ردّ + the next send) instead of a horizontal-scroll table — reads like an app
  on a phone.

## 2026-12-16 — Campaign "mission control" table (جهات الحملة)

### Added
- A unified **"جهات الحملة" table** at the top of the campaign Performance tab: one row per
  company/opportunity showing **the company (→ profile), status, round, and the funnel —
  مُرسل / فُتح / ردّ — plus the next scheduled send** (sequence label + time, or "موقوف" /
  "مستحقّ الآن"). It answers "who was contacted, who's next, and the result" on one screen,
  so you stop opening several pages to understand a campaign. Scrollable; counts in header.
- Architecture decision (kept): **Companies = the accounts/data+contacts layer, Opportunities
  = the CRM pipeline** — both kept, no separate CRM section; the fix for scattered context is
  this campaign hub, not restructuring the entities.

## 2026-12-16 — Campaign fixes: round opens, scrollers, per-opportunity counters

### Fixed
- **Rounds breakdown "opened" (and sent) now match the campaign funnel.** The per-round
  counts required `sentAt` inside the round window, so any actually-sent/opened email with
  a null `sentAt` (or one outside the windows) was dropped — showing 0 opens while the
  funnel showed e.g. 12. Now "sent" is defined by status (Sent/Delivered/Opened/Clicked,
  matching the funnel) and windowed by `sentAt` **or `createdAt`** as a fallback, so no
  email is lost and the totals reconcile with the funnel.

### Changed
- The campaign's **"الفرص الناتجة" and "الشركات المرتبطة" lists now scroll** (max-height +
  overflow) instead of running the page long, each with a **count badge** in its header.
- Each opportunity row in a campaign shows **stacked message counters — مُرسل / قيد الإرسال**
  (sent vs drafts+queued) — for a quick sense of outreach progress per opportunity.

## 2026-12-16 — Inbox: reply cards show the opportunity's 360° context

### Changed
- Each inbox reply now shows the **opportunity's context** (أُضيفت + الجولة + المصدر) in its
  opportunity panel, next to the company, opportunity, campaign and the reply itself. When a
  customer replies, you see at a glance which company it is, from which round it was added
  and why — the smart-CRM view: reply + full context in one place.

## 2026-12-16 — Opportunities list: company-first unified cards

### Changed
- The opportunities list rows were **unified to lead with the company**, not the need:
  a **bold company name linked straight to its profile**, the need + campaign as a
  secondary line, and the **compact 360° context** (أُضيفت + الجولة + المصدر) on every row —
  consistent with the message cards and the campaign's opportunity rows. Keeps the score
  ring, outreach/follow-up badges, status/priority and value. Scanning the list now reads
  "which company, from which round, why" at a glance.

## 2026-12-16 — Opportunity 360° context (added when / round / source / why)

### Added
- A **"why this opportunity exists" context strip** on the opportunity page and a **compact
  version on each opportunity row inside its campaign**: **when the company was added**
  (date + relative), **which round** it came from (derived from briefing windows via new
  `getBriefingBounds` / `roundForDate`), **the discovery source** (`company.discoverySource`
  or first data source), the **evidence count**, and the **targeting rationale**
  (`targetingReason`). Answers at a glance where a targeted company came from and why it was
  selected — the holistic view the campaign/opportunity screens were missing.

## 2026-12-16 — Message cards lead with the company (+ profile link)

### Changed
- Message cards (review queue + scheduled automated sends) were **redesigned to lead with
  the company**, not the subject: a company avatar + the **bold company name linked straight
  to its profile** (`/targeting/<id>`), the subject as a secondary line, and clear quick
  links — **«بروفايل الشركة» · «الفرصة» · «الحملة»** — via a shared `CompanyCardHead`. Opening
  the company profile from a message card is now a first-class, obvious action. Scheduled
  cards keep their countdown + "الرسالة N من M" + "أُرسل سابقاً لهذا العميل". (`ScheduledSend`
  now carries `companyId`.)

## 2026-12-15 — Landing pages: branded starter template

### Added
- New landing pages created without HTML now start from a **professional, NX-branded
  skeleton** (`defaultLandingHtml`): a navy→teal gradient hero with a WhatsApp CTA, a
  benefits grid, a CTA band and a footer — responsive and RTL, with truth-only placeholder
  copy to edit. So a draft is **immediately previewable** instead of blank (the founder can
  create + preview + publish, or hand it to Claude to refine). Claude-supplied HTML is used
  as-is.

## 2026-12-15 — Landing pages: draft preview + URL-safe slugs

### Added
- **Draft preview:** a draft landing page is now visible at its `/landing/<slug>` URL to an
  **authenticated admin** (with a clear "معاينة مسودة" banner), while staying **404 for the
  public** and `noindex`. A **"معاينة"** button was added to each row in the admin list, so
  you can review a Claude-designed page before publishing. (Published pages are unchanged.)

### Fixed
- **URL-safe slugs:** `slugify` now produces ASCII-only slugs; a non-Latin (e.g. Arabic)
  title falls back to a short random slug (`page-xxxxx`) instead of an Arabic slug that
  failed to resolve on the public route. A meaningful English slug can be passed explicitly
  on create (the MCP tool hint was updated).

## 2026-12-15 — Link landing pages to campaigns (campaign UI)

### Added
- A **"صفحات الهبوط" card on the campaign** (Settings tab): lists landing pages linked to
  that campaign with their public `/landing/<slug>` link, status and view count, an **attach**
  picker (link an existing unlinked page) and **فكّ الربط** (detach), plus a shortcut to
  create a new page. Backed by `listLandingByCampaign` / `listLinkableLandingPages` and
  `setLandingCampaignAction`. Closes the loop so a campaign's outreach can point at its
  landing page and track visits.

## 2026-12-15 — Executive briefing: rounds counter + per-round breakdown

### Added
- The **Executive Briefing** card now leads with a **rounds counter** (number of
  briefings = completed rounds) and a **per-round funnel breakdown** — small counters for
  **مؤهلة / مُرسل / مفتوح / ردّ** for the current round and each recent round. A "round" is
  derived from the time window between consecutive briefings (no schema change) via the new
  `getRoundsSummary({ campaignId? })` service and shared `RoundsBreakdown` component.
- The **executive briefing + a campaign-scoped rounds breakdown** now also appear **inside
  each campaign** (Performance tab), so the funnel counts are specific to that campaign.

## 2026-12-15 — Native landing pages + Landing Design Guide

### Added
- **Landing Design Guide** ("دليل تصميم صفحات الهبوط") — a second MCP-enforced rules
  engine (same shape as the Message Writing Guide, single-scope): sections of
  mandatory/recommended/forbidden rules covering structure, truth-only copy, NX identity,
  SEO/AEO, and performance; versioned with history/restore; read-gated. Lives in
  Settings → "دليل الهبوط". The guide editor is now a shared `GuideEditor` component used
  by both guides (the message-specific editor was removed).
- **Native landing pages** hosted at **`/landing/<slug>`**:
  - New `LandingPage` model (slug, title, status, html, SEO, campaign link, views,
    guideVersion) + migration.
  - **Public, unauthenticated render** at `/landing/[slug]` (added to middleware
    PUBLIC_PATHS) — Claude/founder-authored HTML is **sanitised** before it reaches the
    browser (`sanitizeLandingHtml`: structural + text + media tags, `class`/`id`/`style`
    and a `<style>` CSS block allowed; `<script>`, event handlers and `javascript:` URLs
    stripped). SEO title/description via Next metadata; a view counter; drafts 404.
  - **MCP tools** (gated by reading the guide): `get_landing_guide`, `create_landing_page`,
    `update_landing_page`, `publish_landing_page`, `unpublish_landing_page`,
    `list_landing_pages`.
  - **Admin section** `/landing-pages` (sidebar: "صفحات الهبوط"): create a draft, see
    status/views/campaign/guide version, open the public link, publish/unpublish, delete.
- Verified end-to-end: creation refused before reading the guide → guide read → draft
  created → published → public page renders the styled HTML with the injected `<script>`
  stripped; drafts/unknown slugs 404.

### Note
- Per-tenant isolation of landing pages (when iSales becomes multi-tenant SaaS) is a
  future phase — see [docs/future/SAAS.md](docs/future/SAAS.md).

## 2026-12-15 — Settings redesign + business-knowledge cleanup

### Changed
- **Settings redesigned to a master-detail shell** (NX Admin Hub style): a horizontal
  pill nav that shows **one section at a time** instead of one long scroll; deep links
  (`#section`) still work. Replaces the old scrollspy rail.
- **Business knowledge reorganised:** tabs are now **الشركة · ما نقدّمه · السياسات · الحدود**.
  - "العروض" renamed **"ما نقدّمه"** with a note explaining its purpose (it feeds Claude's
    workspace context and auto-suggests an opportunity's product) — answering "what is this for".
  - **Policies** and **Limits** panels gained inline descriptions + per-field hints.
  - The standalone **"القوالب" (templates) tab was removed** — redundant now that the Message
    Writing Guide governs drafting; stored `emailTemplates` data is preserved untouched.
- Removed the now-dead `settings-nav.tsx` and `templates-editor.tsx`.

## 2026-12-15 — Message Writing Guide (MCP-enforced rules engine)

### Added
- **Message Writing Guide** ("دليل صياغة الرسائل") in Settings — a structured, versioned,
  MCP-enforced rules engine for how Claude writes campaign **email & WhatsApp** messages,
  modelled on NX Admin Hub's landing design guide (same function and design):
  - Rules organised in **sections**, each rule typed **إلزامي / موصى به / ممنوع** with an
    enabled toggle and a **channel scope** (all / email / WhatsApp); reorder, add, delete.
  - A **version card** with per-type counts, a **"معاينة ما يقرؤه Claude"** dialog (compiled
    text per channel), an **enforcement toggle** + **read-validity hours**, and full
    **version history with restore** (no version is ever deleted).
  - **Read-gating:** Claude must call `get_writing_guidelines` before drafting;
    `create_email_draft` / `update_email_draft` are refused (`read_guidelines_first`) until
    the current version has been read within the validity window. Ships with a built-in
    default guide (NX's conventions) so it works out of the box.
  - `get_writing_guidelines` now compiles the enabled rules (grouped by type) + campaign
    instructions and returns the current version; the legacy free-text layers are migrated
    into the guide's intro on first load.

## 2026-12-14 — Next version: send-safety (Phase 1), inbox, results measurement (Phase 3)

### Fixed
- **Replies no longer auto-suppress (serious false-positive fix).** A friendly reply that
  quoted our email was mis-classified as an opt-out — because the classifier read our own
  "إلغاء الاشتراك" footer inside the quoted original — which then **suppressed the address
  and closed the opportunity as Lost**. Now the classifier strips the quoted text and reads
  only the customer's new message (`stripQuotedReply`), and **reply text never suppresses
  or closes** anything: a detected opt-out is a **review flag** ("طلب إيقاف المراسلة") that
  still just stops the journey and marks the opportunity Replied. Real suppression is an
  explicit opt-out only (unsubscribe link / complaint / bounce). Added a **×** to remove an
  address from the do-not-contact list, and reworded the label to **"طلب إيقاف المراسلة"**.
- **Inbound reply body now captured in full.** Resend's `email.received` webhook is
  metadata-only, so replies were recorded with an empty body ("لا محتوى"). `recordInbound`
  now fetches the message from Resend's Receiving API (`src/lib/resend-inbound.ts`) so a
  reply is stored and shown **exactly as the customer wrote it**: text, links, inline
  images (embedded as data URIs — no external fetch), and real file attachments (listed and
  downloaded via `/api/inbound/attachment` with a fresh signed URL per click). The inbox
  sanitizer now permits `img`/`table` tags and `data:`/`http(s)` image sources.
- **Friendly reply address.** The token Reply-To now carries the sender's display name
  (`NX Solutions <r-…@server.nx.sa>`) so customers see a name, not the raw token.

### Changed
- **Brand identity aligned to NX Admin Hub (navy + teal).** Re-skinned the whole app from
  the indigo→purple "AI" palette to **NX's corporate navy** primary with a **teal** accent,
  matching NX Admin Hub — via the CSS design tokens (light + dark), so every surface shifts
  at once: solid navy buttons, navy gradient heroes, navy-tinted shadows, cool-gray
  background. Also retuned the few hardcoded accents (funnel bars, timeline dots, board
  column) off purple. Component shapes (rounded cards, soft-tinted icon squares, pill
  badges) already matched the Hub.
- **Design polish: accessible focus + staggered motion.** Added an elegant keyboard
  `:focus-visible` ring across the whole app (mouse clicks stay clean), and a `.stagger`
  utility so list/grid items cascade in on load instead of mounting at once — applied to
  the opportunities list and the companies grid. Builds on the existing design system
  (grain, glass, gradient, sheen, tinted shadows, thin scrollbars) rather than piling on
  effects.
- **360° cross-linking + inbox dedupe.** The message queue no longer duplicates the inbox —
  the "الردود الواردة" list became a single compact link to `/inbox` (with a count), so
  replies have one home. Entity names are now consistent deep links: a company's campaigns
  link to the campaign page, and a message row's campaign links to it too — so Company ↔
  Opportunity ↔ Campaign ↔ Messages are one click apart from anywhere.

### Added
- **Smart reply classification by Claude.** The keyword rules are now just a first pass —
  Claude reads replies over MCP (`get_inbound_emails` returns the quote-stripped text + a
  `needsReview` flag) and sets an accurate class via a new `classify_inbound_reply` tool,
  with an optional note (reasoning + suggested next action) and a suggested reply draft.
  The inbox shows a **"✨ راجعه Claude"** badge, the note, and a **"ردّ (باقتراح Claude)"**
  button that pre-fills the draft. Label + guidance only — never sends, suppresses, or
  changes opportunity status.
- **Notification center.** A bell in the top bar with a live count opens a detailed,
  actionable panel grouping everything that needs attention — new customer replies, drafts
  awaiting approval, follow-ups due now, imminent automated sends (within 2h), and
  sending-health alerts. Each group and item deep-links to where it's handled; the badge
  reflects real pending work and shrinks as you act on it (no "mark read" to manage).
  `src/lib/services/notifications.ts` + `NotificationBell`.
- **Pagination across the long lists.** Companies, opportunities, the message queue, and
  the inbox now paginate (URL-driven `page`, preserving the active filters) instead of
  capping at 100 — with a shared RTL-aware `Pagination` component (page window + "from–to
  من total"). The inbox paginates and counts per classification server-side via the stored
  `raw._classification` JSON path, so the filter chips stay accurate across all pages.
- **CRM-style confirm dialogs.** Consequential actions now confirm with a plain-language
  **"ما سيحدث"** box before they fire — removing an address from the do-not-contact list
  ("سيُسمح بمراسلته مجدداً") and converting an opportunity to Lost ("تتحوّل إلى خاسرة
  وتتوقف المتابعة — يمكن إعادة فتحها"). Reusable `ConfirmAction`
  (`src/components/ui/confirm-action.tsx`).
- **Send-queue filter bar + bulk send.** The review/send queue gains free-text search
  (subject / recipient / company), a campaign picker, and status chips (all / awaiting-send
  / sent), all URL-driven. When filtered to one campaign, a **"اعتماد وإرسال دفعة"** button
  approves + sends up to 20 of its pending drafts in one click through the normal send path
  (eligibility, suppression, daily limit, dedupe all still apply); it refuses when the
  campaign is paused and reports sent / held / skipped with reasons.

### Changed
- **Campaign detail reorganised into tabs.** The long single-column page is now a premium
  hero + action bar, an always-visible six-KPI strip, and three top-level tabs —
  **الأداء** (funnel, run log, per-step journey analytics, won deals, resulting
  opportunities/companies), **الرسائل** (the campaign's full email journey), and
  **الإعدادات** (sending config, run-path, journey editor, default assets, Claude brief).
  Performance and messages are now cleanly separate from configuration and easy to follow.
- **Settings redesigned.** The settings page is now a professional, sectioned
  experience: a gradient hero with a setup-completion ring, a sticky section index with
  scrollspy (a horizontal chip bar on mobile), and eight clearly-headed sections
  (setup/integrations, business knowledge, writing library, sending & replies, Claude
  connection, storage, diagnostics & security, danger zone) — same forms, far clearer.
- **Card system polish.** Cards gain a subtle "lit-from-above" top highlight and a
  refined hover lift (tinted shadow + primary-tinted border); `Card` now takes an
  `interactive` prop. Propagates across every page.
- **Companies as a premium card grid.** The company directory is now a responsive card
  grid (letter avatar, fit badge, source, filled/empty channel chips, opportunity count,
  hover actions, and a data-completeness strip along each card's bottom edge) instead of
  flat rows, no longer nested inside an outer card.
- **Campaign detail hero.** A gradient hero (sheen + glow, glass icon chip, white-tinted
  status/priority/mode chips, objective) replaces the plain title row.
- **Composed empty states + glossy headers.** Empty states now have a soft spotlight and
  concentric rings around the icon for an intentional "getting-started" feel; page-header
  gradient icon chips get a subtle sheen. Both propagate app-wide.

### Fixed
- **Journey with a malformed step no longer crashes the campaign page.** `parseJourney`
  now normalizes every step (valid `trigger.on` + `action`), and the journey editor is
  defensive too — so a journey created via MCP/seed/legacy that lacks a step `trigger`
  can't take down the campaign detail page or its analytics.

### Fixed / improved
- **Scheduled-send rows stack on mobile.** Each automated scheduled send now stacks its
  content and actions vertically on phones (they were cramped side-by-side, squeezing the
  countdown and date). Fix applies everywhere the component is used (messages, opportunity,
  company, follow-ups).
- **Mobile polish.** The campaign-performance table on the analytics page now renders as
  per-campaign cards on phones (it was cut off in a horizontal scroll), and the company
  profile hero's data-completeness indicator moved to a full-width row on mobile so it no
  longer overlaps the cover.

### Added
- **Messages split into 3 clear tabs + prior-sent history.** The messages page now has
  three distinct tabs — **الإرسال الآلي المجدول** (automated journey sends with
  countdowns), **طابور المراجعة والإرسال** (the manual draft/approval queue), and **حسب
  الحملة** — each with a count, so the automated vs manual paths are obvious at a glance.
  Every scheduled automated send now shows an expandable **"أُرسل سابقاً لهذا العميل"** list
  (prior messages to that customer with their status + time), so you see what already went
  before the upcoming follow-up. Also fixed a countdown hydration warning.
- **Resend domains & DNS, managed in-app.** Settings → الإرسال والردود → "نطاقات Resend
  وسجلات DNS" now **pulls the real domains from Resend via its API** (using the existing
  `RESEND_API_KEY`) with their exact DNS records (DKIM/SPF/DMARC/MX) and per-record
  verification status, and can **add a domain** and **re-verify** it — the whole domain
  lifecycle runs from the platform, no Resend dashboard needed. Without the key it falls
  back to a static guide computed from the stored sending/reply domains. Ready for
  per-workspace domains under future multi-tenancy.
- **360° customer-journey panel.** The opportunity's email tab now opens with a status
  banner that answers at a glance: did the customer reply (→ green "المتابعات موقوفة، لن
  تصله رسائل أخرى"), is the automated journey active (amber, with the exact next-send
  date), stopped, or finished — plus a progress bar ("أُرسلت N من M · فُتح X · نُقر Y") and
  each sent message numbered N of M. Built so a sales/marketing manager sees the whole
  journey and never annoys a customer who already replied.
- **Monthly revenue trend.** The revenue tab now has an "اتجاه الإيراد الشهري" bar chart
  of the last 6 months of closed deals (annualized value + deal count per month).
- **CSV export.** Export buttons on the opportunities list, companies list, and the
  revenue tab download the data as CSV (`/api/export/opportunities|companies|deals`),
  auth-gated, with a UTF-8 BOM so Excel reads the Arabic correctly and proper quoting of
  commas/quotes/newlines. Deals export carries the real deal value + annualized value.
- **Loss-reason capture + win/loss analysis (Phase 3).** A "تسجيل خسارة" action on the
  opportunity marks it Lost with a structured reason (price, timing, competitor, no need,
  no reply, unreachable, other) plus an optional note. The funnel page gains an "أسباب
  الخسارة" breakdown showing the distribution across lost deals — so the platform now
  measures why deals are lost, not only the revenue of the ones won.
- **Dashboard revenue strip (Phase 3).** The command center now opens with the money:
  a prominent strip shows annual realized revenue, ARR, won-deal count + win rate, and
  this-month bookings, linking through to the revenue tab. Shown only once a deal exists.
- **Campaign-level revenue (Phase 3).** The campaign page now closes the loop from
  outreach to money: its won-value stat uses the real recorded deal value (monthly
  annualized), its funnel counts the Meeting/Quote stages, and a new "صفقات الحملة
  المكسوبة" card lists the campaign's won deals with their values and annual total.
- **"ناقصة التواصل" queue (Phase 3).** A new tab on the companies page lists active
  companies that have no contact channel at all (no email, phone, or WhatsApp) — the
  ones that cannot be targeted until a contact is added. It carries a live count, a
  guidance banner, and its own empty state; companies leave the queue automatically once
  any channel is filled (by hand or by Claude via the MCP enrichment tools).
- **Revenue & ROI dashboard (Phase 3).** A new "الإيراد والعائد" tab on the analytics
  page, built on recorded deals: annual contract value, **MRR/ARR** (monthly recurring
  × 12), one-time vs recurring composition, average deal size, win rate, this-month
  bookings, **revenue-by-campaign attribution**, and a recent-wins list. Monthly
  subscriptions are annualized (×12) so recurring and one-off deals compare on one
  yearly scale; all money is computed in integer halalas.
- **Opportunity stages — Meeting + Quote (Phase 3).** Two stages added between
  "ردّ وارد" and "مكسوبة": **اجتماع** (Meeting) and **عرض سعر** (Quote). They appear in
  the one-click status ladder, the status badge, the opportunities filter, and the
  funnel (cumulative meeting-rate / quote-rate bars) — so the pipeline now measures the
  full path from reply to a closed deal.
- **Record a deal (results measurement, Phase 3 start).** A "تسجيل صفقة" action on the
  opportunity captures the product, value, contract type (one-time / monthly / yearly),
  and close date; **money is stored as integer halalas** (per the money standard) and
  displayed in riyals (with the yearly figure for a monthly subscription). It marks the
  opportunity Won, logs to the timeline/audit, and the funnel's won-value now uses the
  recorded deal value.
- **Writing-guidelines library.** Layered drafting rules in Settings — a general layer
  plus per-channel layers (email / WhatsApp / call) — written once and versioned. A
  `getWritingGuidelines` service composes them with a campaign's own instructions
  (priority: campaign > channel > general), exposed to Claude as the new
  **`get_writing_guidelines`** MCP tool so it reads them before every draft.
- **Add a company and start outreach from one screen.** The "add company" dialog now
  takes contact channels (email + country-code mobile/WhatsApp) and a required source,
  de-dups by domain/email/mobile (links to the existing record), refuses a suppressed
  email, and — when a campaign is chosen — creates the opportunity in it and schedules
  the start (immediately / after a delay / at a specific Riyadh time). The first message
  is either the founder's own draft or a high-priority task for Claude to write.
- **Richer scheduled-send countdown + message numbering.** The upcoming automated send
  now shows a fixed-size day/hour/minute/second countdown (seconds dimmed, exact Riyadh
  date/time beneath) that never resizes the card as it ticks, labelled **"الرسالة N من
  M"** for its place in the sequence, with paused/overdue states. Shown on the
  opportunity, campaign, messages auto-send, and follow-ups surfaces.
- **Inbox section** (`/inbox`, in the nav with a badge): customer replies with filter
  chips by classification, and a context card per reply — the reply body, its class, the
  outbound message it answers, the customer (company/email/phone/contact), and the linked
  opportunity with status/campaign/next action, plus reply + open-opportunity actions.
- Project **quality standards** captured under `docs/standards/` (admin-panel + website
  pages) and referenced from `CLAUDE.md`.
- **Inbound replies resolve to their message, are classified, and forwarded.** Each
  outbound email now carries a unique signed Reply-To on the inbound subdomain
  (`r-<id>-<sig>@reply.nx.sa`, configurable in Settings) so a reply resolves straight to
  its message/opportunity (sender-match is the fallback). Replies are classified
  (auto-reply / requested-stop / interested / other): a real reply stops the journey and
  moves the opportunity to Replied with next action "رد المؤسس"; an opt-out suppresses
  the address ("إيقاف من العميل") and closes the opportunity; an out-of-office auto-reply
  does neither. Every reply is also forwarded to the founder's configured address.
- **Search by email and phone, from mobile.** The ⌘K palette (and a new mobile search
  icon in the top bar — phones previously had none) now searches, server-side, across
  names (ar/en), domain, sector, every email channel, and phone/mobile/WhatsApp in any
  format (05…, +9665…, partial), plus a company's contacts — and adds a **messages**
  group (by recipient/sender/subject). Results are grouped by type with emails/numbers
  shown LTR.
- **Manual outreach stop/resume from one control, everywhere.** A stop button with a
  reason (replied / requested-stop / phone-follow-up / other) and scope (this
  opportunity, or all the company's campaigns) on the opportunity page, the company
  profile, and the scheduled-sends (auto-send) rows. One source of truth — fields on the
  opportunity and company — read by the send gate (`checkEligibility` → `outreach_stopped`)
  and every screen, so a stop anywhere shows everywhere and blocks all sending. Resume
  doesn't send immediately; it clears the stop so the next step reschedules. Every
  stop/resume is on the opportunity timeline and the audit log.
- **HTML emails are sanitized and sent two-part.** A shared allowlist sanitizer
  (`src/lib/sanitize-html.ts`) cleans any HTML body (keeps `p/br/div/span/a/strong/
  ul/li/h1-3` + `dir/style/href`, drops scripts, event handlers, and unsafe URLs);
  plain text still becomes paragraphs. Sends now include a plain-text part extracted
  from the clean HTML. The journey-step editor shows a **format badge (text/HTML)** and
  an **edit/preview toggle** that renders the formatted message instead of raw tags.

### Fixed
- **A customer reply now cancels their scheduled follow-ups.** `stopJourney` cancels
  every pending `JourneyAction` for the opportunity (not just flipping its status), and
  the journey runner skips any opportunity whose journey is no longer active — so once a
  customer replies (or the opportunity is closed/stopped), the queued automated messages
  do not go out. The journey existed only to chase a reply.
- **Pausing a campaign now stops all sending.** A non-active status (Paused / Archived /
  Draft) blocks outreach just like the `sendingPaused` switch — checked in
  `checkEligibility` at send time, so a message scheduled before the pause is still
  blocked. Journey steps that come due during a pause stay **pending** (not sent, not
  consumed) and run on the next tick after the campaign resumes. The campaign page shows
  a "paused since … · N pending" alert, and pause/resume is recorded (new `pausedAt` /
  `pausedBy` on `Campaign`, plus the audit log naming who paused/resumed).

## 2026-12-11 — UX pass, compliance, integrations hub

### Added
- Comprehensive English documentation set (README, CLAUDE.md, CHANGELOG, `docs/`,
  `docs/future/SAAS.md`).
- Companies directory: **bulk actions** — select multiple companies and bulk
  archive/restore or add-to-campaign from a sticky action bar.
- Insights funnel: **per-stage dwell time** panel (how long opportunities sit in each
  stage, slowest highlighted).

### Fixed
- Insights accuracy: the campaign-performance **"شركات"** count now reflects the
  distinct companies the campaign actually touched (via its opportunities), not only
  the many-to-many link — which `upsert_opportunity` did not populate. That link is now
  also kept in step when an opportunity is created/updated in a campaign.
- Insights "عمر الفرص المفتوحة" now measures true age from creation, not last edit.
- WhatsApp message **tone variants** (from-email / short intro / follow-up), switchable
  with one tap in the opportunity's WhatsApp tab, then freely editable.
- Opportunity detail: one-click **status changer** along the pipeline, and a **richer
  timeline** that includes email engagement milestones (delivered / opened / clicked /
  bounced / complained) and distinct inbound-reply entries.
- Campaign detail: the journey editor, per-step analytics, and campaign email journey
  are consolidated into one **"مسار التسويق والتحليلات"** control panel (status header +
  الإعداد / الأداء / الرسائل tabs).
- Follow-ups / re-targeting tab clarified: a collapsible "how it works" explainer, and
  the "needs follow-up or re-targeting" list is now **grouped by reason** (cold / due /
  waiting / recent) with per-group icon, count, and criterion, and each row shows the
  exact reason and days since last contact.
- App-like mobile experience: bottom tab bar + "More" bottom sheet, and notification
  badges for drafts awaiting approval and follow-ups due.
- Messages grouped **by campaign** (card per campaign with counts + details).
- A **sending-health** panel on the messages page (deliverability, bounce/complaint
  rates with thresholds and alerts).
- **Email compliance**: one-click unsubscribe (footer + `List-Unsubscribe` headers +
  signed public page), reinforcing the permanent suppression list.
- Unified **"التكاملات والقنوات"** (Integrations) hub in Settings (Resend, TikTok,
  WhatsApp, Claude MCP, R2).
- Full company-profile redesign: premium hero, quick-stats strip, qualification +
  pipeline side by side, app-style contacts, inbox-style message history.
- Opportunity detail quick-stats strip.

### Changed
- Cleaner company filters (deduplicated sector/city, case-insensitive matching;
  migration normalizes existing text).
- Dashboard "متابعة مستحقّة" now points to the follow-ups page.

## 2026-12-09 — TikTok & social

### Added
- Social section (TikTok phase 1): MCP-generated content staged for review/publishing.
- TikTok integration: OAuth connect + Content Posting API (inbox draft + direct post).
- TikTok post analytics, account stats, webhooks, and scheduling.
- WhatsApp version generated from an opportunity's email.
- Companies directory: classification, campaign source, and archive.
- Clearer automated journey: H:M:S countdown, stop conditions, step labels.

## 2026-12-08 — Redesign, journeys, merges

### Added
- Bespoke redesign across all pages; new design language + Email/WhatsApp journey tabs.
- Event-driven **marketing journey** + re-targeting queue; journey delays + internal
  scheduler worker; per-step journey analytics.
- One-click re-targeting mechanism; scheduled automated sends with a true preview.
- Global **⌘K command palette** (fuzzy nav + live company/opportunity/campaign search).
- Merge tags for personalized drafts and journey steps.
- In-app toasts for every server action.
- R2 storage for email media & attachments; hybrid campaign assets + draft test-send.
- Tracking pipeline with per-stage timestamps; smart reply inbox; funnel aging &
  bottlenecks.

### Changed
- Merged pages: **Insights** (funnel + analytics) and **Followups** (schedule +
  retarget); old routes redirect.
- Timestamps pinned to Saudi time (Asia/Riyadh); English timestamps platform-wide.

### Fixed
- Journey editor: allow `0` for `afterDays` (a `||` fallback had turned 0 into 3).

## 2026-12-06 / 12-07 — Profiles, funnel, outreach controls

### Added
- Company profile as a hub (tabbed opportunities + messages); redesigned profile;
  sales funnel; actionable dashboard; pipeline board; task detail; templates;
  diagnostics.
- Approve/send folded into opportunities; email attachments; contact completeness.
- Platform-managed, configurable email signature; configurable Reply-To.
- Onboarding guide + per-campaign run-path wizard; opportunity-qualification bar.
- Guarded data-reset in Settings.

### Changed
- Renamed the "الاستهداف" nav/page to "الشركات" and tightened company↔opportunity links.
- Design overhaul: signature gradient system, layered depth, premium KPIs.

## 2026-11-29 / 11-30 — Foundation

### Added
- Initial platform: Next.js + Prisma/PostgreSQL + MCP + Resend + Docker Compose.
- Token-in-URL MCP endpoint for header-less connectors; `update_settings` and
  `upsert_campaign` tools; full Opportunities section + self-serve connect card.
- Flexible `offerings` list replacing the rigid products/pricing/idealCustomers trio.

### Fixed
- Coolify deploy uses `expose` instead of host port binding.
- MCP returns `404` for `/.well-known/*` and drops `WWW-Authenticate` on 401 to avoid
  Claude's OAuth auto-trigger.

- Correction (owner, 2026-12-24): open/click tracking and journey follow-up of already-sent messages continue on stopped campaigns; the stop gate blocks only new outreach (drafts/search/generation). Reverted the journey trigger/due/scheduled filtering added earlier the same day; journey drafts exempt from the draft stop gate. Pre-existing pause check on actual journey step sending unchanged.

- Deep expert round 2026-12-24 (16 experts via NX Engineering Core, cybersecurity deferred by owner): docs/EXPERT-DEEP-REVIEW-2026-12-24.md. Safe pilot fixes on messages queue only: one trusted pending counter across nav badge/tab/dashboard, next-action strip + per-message generated/ready/held badges, queue filters to owner field standard (44px, labels above, NX-blue focus, RTL chevron). Structural/visual changes are proposals awaiting owner verdict.
