# iSales design system v3 (2026-12-29)

Radical redesign, section by section with a screenshot gate (desktop 1440 +
mobile 390, inspected by eye before leaving each section). This document is
the one source for tokens, components and rules. It serves every surface —
including followups/inbox/opportunities/targeting/campaign detail/settings,
whose component props were kept stable/backward-compatible.

## Direction

Quiet professional SaaS: light surfaces, **NX navy as the single accent**,
Tajawal, RTL, plain Saudi Arabic copy. No gradient hero bands, no grain,
no glow, no oversized page titles, no Admin Hub elements. Decision first:
the home page leads with what needs the owner now; setup is a compact card
at the end, never a giant card on top.

## Tokens (`src/app/globals.css`)

| Token | Value / rule |
|---|---|
| `--background` | `216 27% 96%` cool light grey-blue page |
| `--card` / `--surface-2` / `--surface-3` | white / inset well / track & table head |
| `--primary` | `213 58% 27%` NX navy — buttons, active nav, links, KPI emphasis |
| `--accent` | `212 45% 93%` navy tint — hover, selected wash, icon tiles |
| `--muted-foreground` | `215 16% 38%` — AA on white and on `--background` |
| `--destructive/--success/--warning/--info` | semantic only, never decoration |
| `--border` / `--input` | `214 20% 87%` / `214 18% 82%` |
| `--radius` | `0.75rem` cards (12px); controls 10px; chips/badges pill |
| `--space-section` | `1.25rem` vertical rhythm between sections |
| `--text-display` | page title 24–28px (`clamp(1.5rem,1.8vw,1.75rem)`) |
| `--text-title` / `--text-body` / `--text-caption` | 16 / 15 / 13px — nothing meaningful below 13px |
| Tailwind type scale | xs 13 / sm 14 / base 15 / lg 17 / xl 19 / 2xl 22 / 3xl 26px, line-height 1.35–1.65; inputs 14px desktop, 16px mobile; tabular numbers |
| `--touch` | `2.75rem` = 44px minimum target everywhere |
| `--ease`, `--dur-fast`, `--dur` | `cubic-bezier(.22,1,.36,1)`, 120ms, 200ms; all motion off under `prefers-reduced-motion` |
| Shadows | `--shadow-xs/sm/md/lg`, navy-tinted, subtle; cards rest on `xs` |

Dark theme keeps the same token names (`.dark` block).

Legacy classes (`grad-bg`, `grad-text`, `glass`, `card-elev`, `sheen`) still
resolve — now to the flat navy system — so parallel sections stay on-brand
without code changes. Do not add new gradient/glow usage.

### Numbers, money, dates

- Latin digits everywhere, tabular (`font-variant-numeric: tabular-nums`
  on `body`), `%` not `٪`, no Arabic-Indic digits in UI copy.
- `.num` / `.money` utilities: tabular + `unicode-bidi: isolate` +
  `white-space: nowrap` — `4,900 ر.س` never splits across lines.
- `time` elements are bidi-isolated globally, so `22 Dec 2026, 11:04 pm`
  never scrambles inside RTL text. Every date is labeled (created / sent /
  due), never bare.

## Components and their sources (licensed, already in the project)

| Component | Source | Notes |
|---|---|---|
| Dialog, DropdownMenu, Label, Select (Radix), Slot, Switch, Tabs | `@radix-ui/*` (MIT) in `package.json` | `src/components/ui/dialog.tsx`, bottom-nav sheet, retarget menu |
| Icons | `lucide-react` (ISC) | one icon set, 18px in nav, 16px in buttons |
| Button / Badge variants | `class-variance-authority` (Apache-2.0) + `clsx`/`tailwind-merge` | shadcn-style pattern, code owned in `src/components/ui/` |
| Animation utilities | `tailwindcss-animate` (MIT) | dialog/sheet entry only |
| Font | Tajawal via `next/font` (`--font-tajawal`) | Arabic + Latin; no letter-spacing on Arabic |

No component was copied from a paid kit; the shadcn-style primitives are
in-repo code built on the Radix primitives above.

### Unified treatments

- **Buttons**: 44px (`lg` 48px), 10px radius, bold 14px; variants
  default (navy) / outline (white + input border) / secondary / ghost /
  destructive. `brand` = default (no gradient).
- **Cards**: white, 1px border, 12px radius, `shadow-xs`, inset 20/24px;
  hover = border tint + `shadow-sm`, never lift/scale.
- **Badges/chips**: pill, 13px bold, tinted ring; counts sit **next to**
  their label (nav, tabs, lanes), never detached at the far edge.
- **Forms**: label above (14px bold), 44px controls, white fill, input
  border, navy focus ring; hint under the control in 13px muted.
  Checkbox/radio rows are 44px; mobile inputs 16px (no iOS zoom).
- **Tables**: one treatment in globals — caption-size bold head on
  `--surface-2`, row dividers, hover wash, tabular numbers.
- **Tabs**: segmented control (`bg-muted/70` track, white active segment,
  navy text, count pill). UrlTabs fit mobile without cutting a tab.
- **KPI rhythm**: label first (13px muted), one 26px tabular number, one
  hint line; or a divided strip (`gap-px` on border) for 5–7 metrics.
- **Empty / loading / error**: `EmptyState` (dashed border, accent icon
  tile, one next step), `Skeleton` shimmer, `RouteError` (tinted icon,
  plain cause, retry). Explainers collapse behind `<details>` disclosures
  instead of permanent dense banners.
- **Page header**: 22–24px title, optional 40px accent icon tile, plain
  description, actions on the same line. Same size/rhythm on every page.
- **Shell**: sidebar 256px solid white, three groups
  (شغل اليوم / البيع / النمو والأدوات), one-line items with comfortable
  icon inset and adjacent count badge; topbar 56px solid, ghost icon
  buttons, muted search field; mobile bottom nav solid (content never
  shows through), active pill, main bottom padding clears it + safe area.

## Accessibility gates

AA contrast (muted text ≥4.5:1 on its surfaces), 44px targets, visible
3px focus ring (`:focus-visible`, forced-colors aware), RTL logical
properties (`ps/pe`, `ms/me`, `start/end`), reduced-motion kills
animation/transition, scroll padding clears sticky chrome.

## No duplicate in-page navigation (owner rule, 2026-12-29)

Binding, platform-wide: **no in-page tabs/pills that repeat the sidebar**
or link to pages that already have their own sidebar menu entry — they
clutter and distract. **Counters live in the sidebar only**; in-page
filter/tab strips carry no count badges. In-page controls remain only
when they change **that page's own content** (status filter, search,
sort, section switcher for sections with no menu entry), simplified to
the minimum. Page-content numbers that are the subject of the page
(queue-health strip, «يعرض X من Y» pagination info, KPI cards) are not
navigation counters and stay.

Applied platform-wide (2026-12-29 audit; screenshots
`~/workspace/isales-qa-shots/no-dup-tabs-2026-12-29/` and
`~/workspace/isales-qa-shots/queues-2026-12-29/`; old links keep working):

**Removed**
- The shared `outreach-tabs` strip (الرسائل/المتابعة والمواعيد/ردود
  العملاء) from messages, inbox and followups — the shared component now
  renders `null`.
- Messages page: a second strip «المتابعات/الطابور/حسب الحملة» and a
  duplicate inbound-replies card. One «عرض حسب الحملة» toggle remains.
- Count badges on in-page tabs/filters (followups queue/retarget/schedule
  tabs, tasks lane pills, lane count in list title, counters line on
  `/tasks`, numeric badges/totals in the followups priority summary —
  counts there are internal only: empty state + first-lane highlight).
- Campaign entity tabs renamed to «رسائل الحملة» / «إعدادات الحملة»
  (they switch that campaign's own content, not platform navigation).

**Kept — in-page content controls only**
- Message status sections; campaigns status filter; companies buckets;
  opportunities cards + view toggle; landing-pages search/status;
  numbers/results sections; campaign/opportunity/company entity section
  tabs; TikTok toggle + its status filter.
- Followups queue/retarget/schedule tabs (switch this page's content)
  and the priority summary cards (next-step content, no numbers).
- Tasks lane pills (status filter, simplified) + sort control; queue
  health strip (the page's subject).
- Settings section pill nav (sections have no sidebar entry; no
  counters on it — nothing duplicate found there).

## Copy rules

Plain Saudi Arabic, no filler, no executor jargon to the owner
(no «منفذ/مرور», no naming the agent product in UI copy — «الذكاء
الاصطناعي»), counters from one definition per surface, dates labeled,
approval mode named exactly as the campaign setting.

## Baseline defects fixed in this scope

- Sidebar badges detached at far edge + icon hugging edge → adjacent
  badge, inset icon, one-line items.
- Mobile bottom nav translucent/overlapping content → solid bar +
  safe-area bottom padding on `main`.
- KPI rhythm sparse/tiny labels → unified StatCard + divided strips.
- Oversized centered-feeling headers → 22–24px unified header.
- Mixed Arabic-Indic/Latin numerals, currency wrapping → Latin tabular
  digits, `.money` nowrap units, `%`.
- Pink/dense alert washes → slim tinted alert rows / collapsed explainers.

## Known leftovers outside this scope (for their owners)

- `/nx-logo.png` returns 307 → `/login` for signed-out visitors
  (middleware), so the real logo cannot render on login/unsubscribe/
  landing until public assets are whitelisted there.
- Queue lane labels (`١ · يحتاج اعتمادك`) and relative times
  («2 minutes ago») come from `src/lib` — Latin digits/Arabic relative
  time should be fixed there.
- Three surface tests assert superseded copy/classes
  (`tests/queue-journey-clarity`, `tests/mobile-ux` card radius,
  companies-per-run label) and need updating to v3 wording.

## iSales wordmark (2026-12-31)

`src/components/isales-wordmark.tsx` is the one product mark in chrome
(sidebar, mobile topbar, login brand panel): gradient teal-blue «i»
(extrabold) against a quieter semibold «Sales», tight tracking, one small
teal dot accent, accessible name «iSales». No tenant subtitle under it —
the «NX Solutions» line was removed as redundant with the logo mark beside
it. `iconOnly` (gradient «i» + dot) is the collapsed/narrow state;
`tone="light"` is for dark brand panels. The tenant logo file itself is
never redrawn.
