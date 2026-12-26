# Documentation

Documentation for **NX Targeting Intelligence**. All documentation is in English; the
product UI is Arabic (RTL). Start with the root [README](../README.md) for the overview
and quick start. Every change is recorded in [CHANGELOG.md](../CHANGELOG.md).

## Index

| Document | What's in it |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design, the outreach loop, the journey engine + scheduler, auth, auditing |
| [DATABASE.md](DATABASE.md) | Every model, enum, relation, index, and the migration list |
| [MCP.md](MCP.md) | The Claude connector: setup, token-in-URL auth, all tools, safety rules |
| [EMAIL.md](EMAIL.md) | Send pipeline, eligibility, suppression, webhooks, one-click unsubscribe, journey, merge tags |
| [JOURNEY-SENDING-RULES.md](JOURNEY-SENDING-RULES.md) | Journey sequencing, holds, stop/restart semantics, auto-closing, queue lanes |
| [INTEGRATIONS.md](INTEGRATIONS.md) | Resend, Cloudflare R2, TikTok, WhatsApp, Claude MCP |
| [CONFIGURATION.md](CONFIGURATION.md) | Every environment variable and how to generate secrets |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Docker Compose, Coolify, the cron worker, migrations, health, webhooks |
| [FEATURES.md](FEATURES.md) | Page-by-page guide to every route |
| [UI-UX-PRO-MAX.md](UI-UX-PRO-MAX.md) | ui-ux-pro-max skill runs: adopted rules, rejected palette/font, visual-identity history |
| [PLATFORM-CRITIQUE-2026-12-26.md](PLATFORM-CRITIQUE-2026-12-26.md) | Frank holistic critique; deferred items named as deferred |
| [EXPERT-DEEP-REVIEW-2026-12-24.md](EXPERT-DEEP-REVIEW-2026-12-24.md) | Deep expert review of the platform |
| [EXPERT-REVIEW-2026-12-24.md](EXPERT-REVIEW-2026-12-24.md) | NX Engineering Core expert-by-expert review |
| [UX-WAVES.md](UX-WAVES.md) | UX wave tracking (done vs deferred) |
| [future/SAAS.md](future/SAAS.md) | Deferred multi-tenant SaaS plan (captured, not started) |

## Operational playbooks (Arabic)

These contain the actual Arabic prompts and daily rhythm used to operate the platform,
so they are kept in Arabic:

- [operating-rhythm.md](operating-rhythm.md) — the daily operating rhythm and the
  scheduled Claude morning-round prompt.
- [roadmap-automation-and-social.md](roadmap-automation-and-social.md) — an earlier
  roadmap for pipeline professionalism and a Buffer-based social section.

## Keeping docs current (binding rule, owner 2026-12-24/26)

Documentation is updated **in the same change** as the work, never after the
fact, so the docs always describe the platform as it actually is. Deferred
work is documented as deferred, never as done. A revert must not delete the
changelog entry of the change it reverts — history stays complete.

Checklist for every PR:

1. `CHANGELOG.md` — dated entry: what changed, why, what was verified, and
   anything deferred or owner-pending (deploy, visual verdict).
2. The topic doc the change touches (EMAIL / JOURNEY-SENDING-RULES / MCP /
   FEATURES / DATABASE / CONFIGURATION / DEPLOYMENT / UI-UX-PRO-MAX).
3. This index when a document is added or renamed.
