# Future Idea — Multi-Tenant SaaS

> **Status: deferred, not started — but the path is decided.** This is a captured
> design, not a commitment to build now. Nothing in the codebase has been changed
> toward it. Read this before starting so the decisions below are not re-litigated.
>
> **Decision (2026-12-14): one codebase, NX becomes tenant #1 — do not fork a
> permanent parallel copy.** This current version keeps running untouched as NX's
> internal tool. When (and only when) SaaS is a serious, resourced decision, we evolve
> **this same repository** into multi-tenant on a `feat/multi-tenancy` branch with a
> staging environment; when that branch is proven, NX's own internal deployment becomes
> **workspace #1** on the multi-tenant codebase (a clean data migration), and the branch
> merges. We deliberately reject the alternative of copying the project into a separate,
> permanently-maintained SaaS repo: that creates two products to patch for every fix,
> security change, and migration, and they inevitably drift apart. A fork/branch is a
> temporary sandbox to build and prove the work safely — not a lasting split. The upside
> of converging: a single source of truth, and NX dogfoods the product as its first
> customer.

## 1. The vision

Today NX Targeting Intelligence is a **single-tenant internal tool**: one company
(NX Solutions), one manager account, one shared database with no tenant boundary.

The future idea is to turn it into a **multi-tenant SaaS** that other businesses can
subscribe to and use exactly the way NX uses it — connect their own Resend and
WhatsApp accounts, run their own targeting campaigns, and let Claude drive outreach
on their own data.

Target end state:

- A public **marketing landing page** as the front-end, where business owners sign up.
- **Self-service onboarding**: create an account, create a workspace, connect Resend
  (email) and WhatsApp (and later TikTok/social), and start using it.
- **Subscription tiers** with usage limits (companies discovered, emails/day, seats).
- A **super-admin dashboard** for the platform operator (NX) to manage tenants,
  plans, and usage.
- Strict **data isolation**: tenant B can never see tenant A's data.

## 2. Why it is deferred

It is **not inherently dangerous or especially hard** — multi-tenancy is a standard,
well-understood pattern used by thousands of SaaS products. The reason to defer and
then do it as its own focused initiative is:

- It is **broad**: it touches every model and every query, not a few files.
- The delicate part is not "breaking current functions" — it is making isolation
  **bulletproof** so one tenant never sees another's data. That needs systematic
  query scoping plus tests, which deserves a dedicated branch and a staging
  environment, not quick commits straight to `main`.
- With only one tenant (NX), a missed scope is invisible — it only bites once a
  second tenant exists. So the foundation can be laid with near-zero behavioral
  change, and the isolation can be proven **before** any second tenant is onboarded.

## 3. Architecture decision (already made)

- **Codebase strategy: one repository, evolve in place, NX = tenant #1.** Do not
  maintain a separate forked SaaS project long-term (see the decision note at the top).
  Build multi-tenancy on a branch of this repo, prove it on staging, then converge.
- **Tenancy model: shared database + `workspaceId` foreign key on every tenant-scoped
  table + application-level scoping.** This is the standard choice for early SaaS —
  simpler and cheaper than schema-per-tenant or database-per-tenant, and sufficient
  at this scale. (Revisit DB-per-tenant only if a large enterprise customer demands
  physical isolation.)
- **Database infrastructure: move off the bundled Postgres to a managed/standalone
  Postgres for SaaS.** Today the database runs as the `db` service **inside the same
  Docker Compose stack** on Coolify (data in the `nx_pgdata` volume, port not exposed) —
  fine for the internal single-tenant tool. For SaaS it should become a **managed or
  dedicated Postgres separate from the app stack** (managed provider, or a standalone
  Coolify resource) to get automated backups + point-in-time recovery, high
  availability/replication, independent scaling, and connection pooling (PgBouncer) for
  multiple app instances. Migration is just `pg_dump`/`pg_restore` + changing
  `DATABASE_URL`; Prisma migrations apply unchanged — no app code change. **Do this now,
  before SaaS, at minimum for backups:** enable automated backups of the current
  `nx_pgdata` volume in Coolify — the internal pipeline data is already real and worth
  protecting.
- **Billing provider: Tap** (Saudi-friendly) is the leading candidate, Stripe the
  fallback. Not needed for the data-isolation foundation; it comes later.
- **Auth: extend the existing custom JWT-cookie auth** into a real `User` +
  `Workspace` + `Membership` model, rather than adopting a heavy third-party auth
  framework — least disruption to what already works.

## 4. Safe, phased plan

Each phase is independently testable. Phases 1–2 change **nothing** about how the
current single NX workspace behaves.

### Phase 0 — Isolation of effort
- Branch `feat/multi-tenancy`.
- A separate **staging** environment (own database) to verify against.

### Phase 1 — Schema foundation (additive, reversible)
- Add models: `Workspace`, `User`, `Membership` (user↔workspace with a role).
- Add a **nullable** `workspaceId` to every tenant-scoped model: `Campaign`,
  `Company`, `Contact`, `Opportunity`, `Activity`, `EmailMessage`, `Suppression`,
  `Task`, `OperationLog`, `Briefing`, `JourneyAction`, `SocialPost`, and make
  `Setting` per-workspace (today it is a singleton).
- Keep it nullable at first so the migration is additive and reversible.

### Phase 2 — Backfill migration
- Create one default workspace ("NX Solutions").
- Assign every existing row to it; make the existing admin its owner.
- After backfill, the platform behaves **identically** — one workspace, same data.

### Phase 3 — Query scoping (the critical phase)
- Thread the current workspace through the session (see §5) into the service layer.
- Scope **every** query by `workspaceId`. This is the step that must be exhaustive;
  add a lint/test to catch any unscoped tenant query.
- The MCP connector token must resolve to a **workspace**, not a single global token —
  each workspace gets its own `/api/mcp/<token>`.

### Phase 4 — Lock it down
- Make `workspaceId` **non-nullable** once backfill + scoping are verified.
- Add row-level tests proving tenant B cannot read tenant A.

### Phase 5 — Accounts & onboarding
- Signup / login / email verification; invite teammates to a workspace.
- Workspace creation wizard: connect Resend, WhatsApp, (TikTok), set company profile.

### Phase 6 — Billing & limits
- Subscription tiers (Tap/Stripe); enforce `operationLimits` per plan
  (companies/run, emails/day, seats, social posts).

### Phase 7 — Super-admin
- Platform-operator dashboard: list tenants, plans, usage, suspend/limit.

### Phase 8 — Public front-end
- Marketing landing page; move the current app under an authenticated area.

## 5. How current work already supports this

The platform is being built so this transition is easier when it comes:

- Integrations/config (Resend, TikTok, signature, templates, limits) are stored in
  the **database** (`Setting`), not hardcoded — straightforward to make per-workspace.
- A unified **"التكاملات والقنوات"** (Integrations) hub already exists in Settings —
  the exact surface each future subscriber will use to connect their own channels.
- No hard "single-user" assumptions are being baked into new features.

## 6. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Missed query scope → cross-tenant data leak | Exhaustive Phase 3 + tests + lint; prove isolation before any 2nd tenant |
| Migration on live data | Additive nullable column + backfill; reversible; run on staging first |
| Per-tenant secrets (Resend/TikTok keys) | Store encrypted per workspace; never in env for tenant keys |
| MCP token model | One token per workspace, resolving to that workspace's scope |

## Landing pages — per-tenant isolation (future)

Native landing pages now exist (model `LandingPage`, public `/landing/<slug>`, the
Landing Design Guide, and MCP create/publish tools). For multi-tenant SaaS they need the
same isolation as the rest of the platform:

- Scope `LandingPage` by `workspaceId`; slugs unique **per tenant** (or per-tenant
  subdomain / path prefix, e.g. `<tenant>.nx.sa/landing/<slug>` or `/l/<tenant>/<slug>`).
- Each tenant edits its own Landing Design Guide (today it is a single shared guide in
  `Setting`, which becomes per-workspace with the rest of settings).
- Per-tenant view/attribution analytics; custom domains per tenant.
- The public render already sanitises HTML, which matters more in a shared-hosting model.

## Self-serve readiness phase 1 (owner 2026-12-31) — done in code

White-label SaaS sold by subscription: a company must run everything from
the platform itself, easy/flexible/smooth. MCP is a power layer from ANY
AI client, never a requirement. Single-tenant still; patterns SaaS-ready.

Done (evidence in code/tests `tests/saas-self-serve-phase1.test.ts`):
- Guided campaign launch wizard `/campaigns/new`: وش تبيع ولمن (prefilled
  from settings offerings, editable inline) → من نستهدف (smart search /
  upload list / existing leads) → الرسالة والرحلة (template library +
  preview + proofreading gate) → حدود الإرسال والاعتماد (plain defaults)
  → مراجعة وإطلاق. Draft autosaves locally, back/next + progress, human
  Arabic validation. Campaign created stopped/draft; launch only on
  explicit review confirmation showing limits/window/approval mode.
- First-run checklist on home: أكمل ملف شركتك، وش نبيع ولمن، اربط بريد
  الإرسال، أنشئ أول حملة، راجع أول رسائل — exact links, real-state
  completion, dismissible, disappears when done. No MCP step.
- Settings guided completeness: every section shows مكتمل/ناقص/اختياري;
  incomplete sections name what is missing and why it matters, fixed in
  the same section. No dead ends.
- Provider-agnostic MCP: «ربط الذكاء الاصطناعي (MCP)» — any MCP client
  (Claude, ChatGPT, others) same server URL/tools/permissions; per-client
  instructions; permission groups قراءة/كتابة/إرسال in plain Arabic;
  connection test + last activity. Token is server-env managed today
  (rotate/revoke = change/remove MCP_TOKEN); per-tenant tokens phase 2.
- AI provider API scaffold «مزودو الذكاء الاصطناعي»: Anthropic/OpenAI,
  AES-256-GCM encrypted keys (secret-box), model selection, enable/disable,
  owner-clicked connection test. Disabled by default, no key required,
  platform works without. Adapter interface `AiProviderAdapter` in
  `src/lib/ai-providers.ts`; providers added gradually behind it.
- Public API readiness «مفاتيح API»: create (shown once, SHA-256 hash
  stored), revoke, قراءة/كتابة/إرسال permissions, plain rate limit
  (60/min per key, enforced at API layer in phase 2). Signed webhooks
  already exist. REST surface itself is phase 2.
- White-label: tenant identity (name/logo/color/sender) from settings
  only; platform copy generic «عميل محتمل», no NX in UI (grep-gated).

## SaaS conversion audit checklist

| Area | Status | Evidence / phase 2 work |
|---|---|---|
| Self-serve campaign launch | Done phase 1 | Wizard above, no MCP needed |
| First-run onboarding | Done phase 1 | Checklist above |
| Settings completeness | Done phase 1 | مكتمل/ناقص/اختياري per section |
| Provider-agnostic MCP | Done phase 1 | Any MCP client, same tools/permissions |
| AI provider APIs | Scaffold phase 1 | Anthropic/OpenAI encrypted keys, adapter interface; in-platform AI features consume it gradually |
| Public API keys | Scaffold phase 1 | Hash storage, permissions, rate-limit label; REST endpoints + enforcement phase 2 |
| White-label identity | Done phase 1 | Settings-only identity, generic copy gate |
| Tenancy isolation | Phase 2 | workspaceId on tenant models + query scoping (§4 phases 1–4) |
| Auth/roles | Phase 2 | User/Workspace/Membership, invite teammates |
| Billing hooks | Phase 2 | Tap/Stripe tiers, per-plan operationLimits (§4 phase 6) |
| i18n/regional | Phase 2 | English UI, 12/24h, timezone, currencies (recorded task) |
| Per-tenant secrets/tokens | Phase 2 | Encrypted per workspace; MCP token per workspace |
| Super-admin | Phase 2 | Tenant list/plans/usage (§4 phase 7) |

No claim beyond code: multi-tenancy, billing, English UI and the REST
surface are NOT built; they are phase 2 as marked.


## Ease gaps closed 2026-12-31 (phase 1)
Wizard journey choice (single vs sequence, persisted), in-platform AI
message generation with evidence formula, guided domain verify, lead
import preview, contextual help. Remaining phase 2: tenancy isolation,
auth/roles, billing/subscriptions, white-label identity per tenant,
English UI + regional settings (12/24h, timezone, currencies), per-tenant
MCP tokens, REST API surface, direct .xlsx parsing, per-lead generation
at dispatch for every campaign path (wizard sample + approval-time
generation is the phase-1 surface).

## Open tasks list
Open project tasks (including the SaaS conversion summary above,
bilingual email notification templates, and WhatsApp completion) are
tracked in [../TASKS.md](../TASKS.md) per the owner rule: recorded in
repo documentation, deleted from the list when completed.
