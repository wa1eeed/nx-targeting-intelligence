# UI/UX Pro Max applied to iSales (2026-12-26)

Owner directed applying https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
(MIT) to iSales style development, inside the existing NX identity
(light surfaces, NX navy/blue accent, Tajawal-era Arabic UI) — the skill's
rules, not a new identity.

## Rules applied (priority order from the skill)

1. Accessibility: visible `:focus-visible` ring kept; settings tabs now
   expose `tablist`/`tab`/`aria-selected`; contrast tokens unchanged (AA).
2. Touch & interaction: 44px targets kept; `cursor-pointer` +
   `touch-action: manipulation` on controls; hover lift only on
   hover-capable fine pointers (no sticky hover on touch).
3. Layout/responsive: no horizontal scroll (overflow-x clip kept);
   settings tab bar sticky under the topbar so sections stay reachable.
4. Typography: body line-height 1.6 for Arabic readability; tabular nums.
5. Animation: context timing kept; `prefers-reduced-motion` respected.
6. Navigation/state preservation: switching settings tabs preserves scroll
   position (explicit `scrollTo(top)` removed — owner-reported jump);
   deep-link `#hash` per section kept.

## Data-truth fix in the same change

Settings «التالي بالترتيب» previously pooled pending journey steps +
approved + retries across ALL campaigns (including stopped ones) and
excluded scheduled-later closings entirely, so it could never match
`/messages?lane=scheduled_later`. Now: same lane definition feeds the
list, approved-but-held and stopped-campaign steps are excluded, scope
is labelled, and the full lane is one link away with its count.

## Deferred (named as deferred, not done)

- Running the skill's Python design-system search: not executed (external
  code); rules were read as text and applied manually.
- Full design-system regeneration / palette change: not done — NX identity
  governs; owner visual verdict after deploy decides further style moves.
