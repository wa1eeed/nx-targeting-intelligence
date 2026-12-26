# UI/UX Pro Max applied to iSales — professional redo (2026-12-26)

Owner directed applying https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
(MIT, v2.15.0, HEAD 6ee57c6) and then demanded complete professionalism
after the first pass only read its rules as text. This redo ran the skill
properly and fixed the defects the first pass left.

## How the skill was run (evidence)

External code was executed only inside a no-network sandbox
(`run-sandboxed`, declared input = the skill folder, declared output dir),
never in the repo or with credentials:

1. Design system: `search.py "Arabic RTL B2B SaaS dashboard settings"
   --design-system -p iSales --variance 3 --motion 2 --density 7`
   → App Shell pattern, Minimalism & Swiss Style, light mode, subtle
   200–250ms hover, checklist: SVG icons, cursor-pointer, 4.5:1 contrast,
   visible focus, reduced motion, responsive 375/768/1024/1440.
2. UX domain: sticky tabs / scroll / focus → sticky nav must not obscure
   content; focus indicator ≥2px perimeter, 3:1 state contrast; honor
   reduced motion, no scroll-jacking.
3. UX domain: settings forms → labels associated, preserve input after
   failed submit, submit feedback, never pre-disable submit.
4. Next.js stack: tabs/pagination navigation uses `scroll={false}`.
5. Style domain, RTL-full filter: bento grid (recorded, not adopted —
   see rejections).

## Adopted, mapped onto NX identity

- App-shell discipline: one outreach door strip (messages = decision,
  followups = scheduled execution, inbox = replies) on all three pages.
- Settings tabs = complete WAI-APG pattern (tablist/tab/tabpanel,
  aria-controls/labelledby, roving tabindex, RTL-aware arrows, Home/End),
  sticky under the 4rem topbar, scroll position preserved by strip offset,
  hash is state not an anchor (panels `panel-<id>`, sections `data-section`).
- Focus: solid 3px NX ring + offset, forced-colors support, scroll-padding
  so focused controls are never hidden under sticky chrome (WCAG 2.4.11).
- Touch: 44px targets, cursor/touch-action, hover lift only on fine
  pointers, selected tab not by colour alone (weight + underline bar).
- Typography: Tajawal (NX rule) with 1.6 Arabic line-height; word wrap
  that does not shatter Arabic words (`break-word`, `anywhere` only for
  URLs/code).
- Motion: subtle state transitions only; smooth scroll only under
  `prefers-reduced-motion: no-preference`.

## Rejected from generated output (NX identity governs)

- Palette `#2563EB` + orange CTA and Plus Jakarta Sans: rejected. NX light
  surfaces, NX blue accent, Tajawal everywhere.
- GSAP ScrollTrigger snippet: rejected for a settings surface (risk and
  weight for zero owner value); CSS transitions suffice.
- Bento-box grid: rejected; settings/queue are scan-and-decide surfaces,
  not asymmetric showcase grids.
- Persisting a generated `MASTER.md`: rejected; repo docs remain the
  single design source of truth.

## Data-truth fixes in the same redo

- `queueLaneWhere()` in campaign-gates is the single lane definition;
  messages page, settings live-status and nav badge all build from it.
  A behavioural test proves it agrees with `classifyQueueLane` on every
  status/hold/content combination (it caught a real held-lane mismatch
  for expired `journey_stopped` holds).
- Settings scope is labelled and exact: global panel counts Active,
  unpaused campaigns only and links to `campaignId=__active__`, the same
  scope it counted. Stopped campaigns (insurance) never pool into
  «التالي بالترتيب». Unstamped closings are counted, linked and warned
  about, but never given a fake planned time.
- Nav badge counts decision-now lanes (awaiting + held) only; it
  previously counted every Approved message, held closings included.
- One sent vocabulary: `SENT_LANE_STATUSES` (incl. Queued, in flight),
  `DISPATCHED_STATUSES` (handed to provider), `ENGAGED_STATUSES`.
- Approved activity-image registry: owner approves per activity in
  Settings; agents pick only from it via MCP `list_activity_images`.
  Used-but-unapproved images are candidates, never silently approved.
- Guide read gate is per campaign with an instruction fingerprint;
  reading campaign A's guide never authorises campaign B.

## Verification

- 116 unit tests pass, including lane-agreement over all row shapes.
- Full build/typecheck run in CI on the PR (Prisma engine download is
  network-blocked on the dev VM; CI is the build proof, stated plainly).
- Visual QA harness screenshots (mobile 390 + desktop 1440) and keyboard/
  scroll interaction checks are attached to the PR report; owner visual
  verdict on the deployed surface remains acceptance.
