# Documentation

Documentation for **NX Targeting Intelligence**. All documentation is in English; the
product UI is Arabic (RTL). Start with the root [README](../README.md) for the overview
and quick start.

## Index

| Document | What's in it |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design, the outreach loop, the journey engine + scheduler, auth, auditing |
| [DATABASE.md](DATABASE.md) | Every model, enum, relation, index, and the migration list |
| [MCP.md](MCP.md) | The Claude connector: setup, token-in-URL auth, all 37 tools, safety rules |
| [EMAIL.md](EMAIL.md) | Send pipeline, eligibility, suppression, webhooks, one-click unsubscribe, journey, merge tags |
| [INTEGRATIONS.md](INTEGRATIONS.md) | Resend, Cloudflare R2, TikTok, WhatsApp, Claude MCP |
| [CONFIGURATION.md](CONFIGURATION.md) | Every environment variable and how to generate secrets |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Docker Compose, Coolify, the cron worker, migrations, health, webhooks |
| [FEATURES.md](FEATURES.md) | Page-by-page guide to every route |
| [future/SAAS.md](future/SAAS.md) | Deferred multi-tenant SaaS plan (captured, not started) |

## Operational playbooks (Arabic)

These contain the actual Arabic prompts and daily rhythm used to operate the platform,
so they are kept in Arabic:

- [operating-rhythm.md](operating-rhythm.md) — the daily operating rhythm and the
  scheduled Claude morning-round prompt.
- [roadmap-automation-and-social.md](roadmap-automation-and-social.md) — an earlier
  roadmap for pipeline professionalism and a Buffer-based social section.

## Keeping docs current

Documentation is updated **alongside** every change, not after the fact. See the
"Documentation" section of [CLAUDE.md](../CLAUDE.md) for the rule and the checklist of
which doc to touch for which kind of change.
