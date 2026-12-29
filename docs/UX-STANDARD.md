# iSales UX standard (owner-confirmed 2026-12-29)

Binding for every page and every future feature. The owner judges the
outcome once (before/after screenshots); corrections become rules here so
they are never repeated. The expert owns discovering flaws the owner did
not name — this standard is applied proactively, not only on request.

## The five rules

1. **One page = one job.** One prominent primary action; everything else
   secondary or hidden until needed. No duplicate navigation, no duplicate
   counters (sidebar only), no description repeating the title, no text
   longer than its need. Advanced detail on demand (disclosure), never
   dumped on first view.
2. **Employee scenarios, not page shapes.** Review each page through real
   tasks («وش أرسل اليوم؟»، «جاني رد، وش أسوي؟»، «أبغى أوقف شركة»).
   If a task needs three pages, the page is wrong however pretty it is.
3. **Five-second test.** On opening any page: where am I, what is my
   status, what is the next step — answerable in five seconds.
4. **Delete / merge / hide first.** Every review starts with what to
   remove, before anything is added. Removal creates clarity.
5. **Owner verdict once.** Before/after screenshots per page (desktop +
   mobile); accepted corrections are written here as standing rules.

## Card standard (platform-wide, no exceptions)

One anatomy everywhere — opportunities, companies, campaigns, tasks,
messages, hot board, landing pages (`src/components/ui/entity-card.tsx`):

```
[leading]  Title — one line, truncated cleanly      [one status badge] [›]
           Context — one line, secondary weight
           Meta: max 3 short items · next step / date
```

- No paragraphs, no text stuffing inside a card. Full text lives on the
  detail page. Max one status badge in the fixed place; priority is an
  accent edge or one meta item, never a second competing badge row.
- **Click contract:** a card with a detail page is clickable as a whole
  (stretched link), with chevron, hover border tint, visible keyboard
  focus, Enter opens. Inner buttons/links sit above and never open the
  card by accident. A card that opens nothing has no pointer cursor, no
  hover effect, no chevron — no lying affordance. No dead or
  half-clickable cards anywhere; verified by actually clicking.
- Same density, padding, radius, badge shape and date format everywhere.

## Opportunity ↔ company (no entity confusion)

- The card represents the **opportunity**: its stage, value, next step and
  date belong to the opportunity. The **company is the context**: name,
  city/activity at secondary visual weight, with a clear link to the
  company page.
- **Short display name** (`src/lib/opportunity-display.ts`): the long
  `need` sentence never appears in full on cards/lists/boards. Display
  name = product if short, else the need's first clause, one line. The
  full need appears only on the opportunity detail page.
- Clicking the card opens the opportunity; inside it, a clear company
  section links to the full company page. On the company page, its
  opportunities are a clear list of the same cards. No company data
  disguised as opportunity data, or the reverse.

## Consistency rules

- Same term for the same thing everywhere (section names, buttons,
  statuses). Primary action in one fixed place; destructive actions
  separated and confirmed.
- Semantic colour = same meaning everywhere (success/warning/danger/info
  tokens only, never decoration). One badge/count shape.
- One date language: plain Arabic relative time with Latin digits
  («قبل 5 دقائق»), labeled absolute dates, Asia/Riyadh. Never English
  relative time inside an Arabic surface.
- Every number has one definition; no competing numbers for the same
  thing on one page; source shown when it matters.
- Empty / loading / error / stopped / scheduled / sent / bounced /
  replied / unsubscribed states: one short phrasing, one next action.
- Plain Saudi Arabic, no filler, no tanween, RTL, AA contrast on actual
  colours, 44px touch targets, visible focus, reduced motion.
- Elegance from restraint: clear type hierarchy, breathing spacing,
  consistent icon meaning, quiet micro-interactions (hover/press/skeleton),
  no ornament. Distinctiveness = precision and consistency.

## Category benchmark (patterns, not identity copying)

Reference class: HubSpot, Pipedrive, Apollo, Brevo. Where iSales was
heavier before this pass, and the decision taken:

| Surface | Category pattern | iSales before | Decision |
|---|---|---|---|
| Pipeline list | One row = deal, stage + value + next activity, company secondary | Company as title, need sentence, 4–5 badges, English dates | Opportunity card anatomy above; one badge; Arabic dates |
| Companies | Clean table/grid, one row per company, filters inline | Duplicate «latest companies» rail + count badges on buckets + cramped cards | Remove duplicate rail and bucket counters; calm cards |
| Home | «Today» decisions first, few KPIs | Same value repeated 3×, three KPI bands | Decisions first, one KPI strip, no repeated number |
| Filters | Inline toolbar, applies as you type/select | Big card, labels above every field, apply+clear buttons, empty space | Compact toolbar; search + selects in one row |
| Detail pages | Header = entity + stage + primary action; tabs for sections | Mixed entity data, competing actions | Entity header, company section separated, one primary |
| Settings | Grouped sections, quiet forms | Long dense panels | Grouped, one job per section, advanced collapsed |

## SaaS-readiness (future, not built now)

iSales is developed today for the owner's own use, to the highest
competitive standard. Later it becomes multi-tenant subscribable SaaS.
Decisions now that keep that path open: reusable components/patterns
(EntityCard, page header, states), generic product terminology (no
owner/NX-specific stuffing inside the general UX), empty/first-run states
designed as if a new user is entering. Explicitly deferred to the SaaS
phase: multi-tenancy, subscriptions, tenant isolation, billing.

## Page inventory (2026-12-29 pass)

Filled per page during the pass: one job, employee scenarios, what was
deleted/merged/hidden, the one primary action, five-second result.
Screenshots: `~/workspace/isales-qa-shots/ux-page-by-page-2026-12-29/`
(before/after, desktop 1440 + mobile 390, representative demo data).

<!-- INVENTORY: filled by the page-by-page pass -->
