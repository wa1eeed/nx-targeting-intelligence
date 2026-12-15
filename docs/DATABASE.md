# Database

PostgreSQL via Prisma. One shared database; the service layer (`src/lib/services/*`)
is the only path to it. Schema: [`prisma/schema.prisma`](../prisma/schema.prisma).
Migrations are versioned under `prisma/migrations/` and applied with
`prisma migrate deploy` on deploy.

## Enums

| Enum | Values |
|---|---|
| `CampaignStatus` | `Draft`, `Active`, `Paused`, `Archived` |
| `CampaignMode` | `ResearchOnly`, `ManualApproval`, `RestrictedAutoSend` |
| `Priority` | `Low`, `Medium`, `High`, `Urgent` |
| `FitRating` | `Unknown`, `Low`, `Medium`, `High` |
| `OpportunityStatus` | `New`, `Qualified`, `Contacted`, `Replied`, `Meeting`, `Quote`, `Won`, `Lost`, `OnHold` |
| `TaskType` | `Research`, `Marketing`, `Followup`, `Enrichment`, `Custom` |
| `TaskStatus` | `Pending`, `Running`, `Completed`, `Failed`, `Cancelled` |
| `EmailDirection` | `Outbound`, `Inbound` |
| `EmailStatus` | `Draft`, `Approved`, `Queued`, `Sent`, `Delivered`, `Opened`, `Clicked`, `Bounced`, `Complained`, `Failed`, `Received` |
| `ChannelEligibility` | `Unknown`, `Eligible`, `Ineligible`, `Unsubscribed` |
| `OperationSource` | `mcp`, `ui`, `system` |
| `OperationStatus` | `ok`, `error` |

## Models

### `Setting` (singleton, id `"singleton"`)
Business knowledge Claude reads and the manager edits. JSON fields:
`companyProfile`, `offerings` (`[{name,description}]`, free text may include pricing),
legacy `products` / `pricing` / `idealCustomers`, `claudeGeneralInstructions`,
`researchPolicy` / `marketingPolicy` / `followupPolicy`, `learnings`,
`emailTemplates` (`[{id,name,subject,body,language}]`),
`emailSignature` (`{enabled,team,brand,phone,email,website}`),
`operationLimits` (e.g. `maxCompaniesPerRun`, `maxEmailsPerDay`),
`mcpSettings`, `resendSettings` (`{from,replyTo,replyDomain,forwardEmail}`),
`tiktokSettings` (connection + OAuth tokens),
`writingGuidelines` (`{version,general,email,whatsapp,call,updatedAt,updatedBy}`).

### `Campaign`
A targeting brief plus outreach policy. Targeting fields (`objective`, `product`,
`targetDescription`, `geoMarket`, `targetingCriteria`, `needSignals`,
`exclusionCriteria`, `preferredSources`, `minQualification`, `companiesPerRun`),
controls (`priority`, `status`, `mode`), sending policy (`dailyEmailLimit`,
`sendWindowStart/End`, `followupEnabled`, `sendingPaused`, `pausedAt`, `pausedBy`),
default assets
(`defaultMedia`, `defaultAttachments`), and the `journey` JSON (event-driven follow-up
sequence). Relations: `companies` (many-to-many `CampaignCompanies`), `opportunities`,
`emails`, `tasks`. Indexed on `status`, `priority`.

### `Company`
A discovered organization. Identity (`nameAr`, `nameEn`, `sector`, `activity`,
`description`, `companySize`, `commercialReg`), location, web (`website`, unique
`domain`), contact channels (`email`, `salesEmail`, `procurementEmail`, `adminEmail`,
`phone`, `mobile`, `whatsapp`, plus `contactEmails` / `contactPhones` / `socialLinks`
JSON, `mapsUrl`), discovery (`discoverySource`, `discoveredAt`), AI assessment
(`claudeAnalysis`, `fitScore`, `fitRating`, `qualification` JSON), provenance
(`dataSources`, `dataCompleteness` 0–100), lifecycle (`archived`, `archivedReason`), and
a company-wide outreach stop (`outreachStoppedAt`/`outreachStoppedReason`/`outreachStoppedBy`).
Relations: `contacts`, `opportunities`, `emails`, `activities`, `campaigns`.
Indexed on `fitRating`, `country`, `sector`, `archived`.

### `Contact`
A person at a company. Identity + per-channel eligibility
(`emailEligibility`, `whatsappEligibility`, `phoneEligibility`, `smsEligibility` —
`ChannelEligibility`), `source`, `verifiedAt`. Cascade-deleted with its company.

### `Opportunity`
A qualified need derived from a company, optionally tied to a campaign. Fields:
`need`, `targetingReason`, `evidence` JSON, `qualificationScore`, `confidence`,
`product`, `outreachStrategy`, `estimatedValue` / `currency` (default `SAR`),
`status`, `priority`, `nextAction`, `followupAt`, `outcomeReason`,
a **won-deal record** (`dealValue` in integer halalas, `dealCurrency`,
`dealContractType` one_time/monthly/yearly, `dealProduct`, `dealClosedAt`),
`journeyStatus` (`active` / `stopped` / `done`), and a manual outreach stop
(`outreachStoppedAt` / `outreachStoppedReason` / `outreachStoppedBy`). Relations:
`emails`, `tasks`,
`activities`. Indexed on `companyId`, `campaignId`, `status`, `priority`, `followupAt`.

### `Activity`
Timeline entry (`created` / `status_change` / `note` / `email` / `task` / `followup` /
`update`) linked to an opportunity and/or company, with `source`. Cascade-deleted.

### `EmailMessage`
Outbound drafts/sends and inbound replies. Links to company/contact/opportunity/
campaign (all nullable, `SetNull` on delete). Content (`toEmail`, `fromEmail`,
`subject`, `body`, `language`, media/attachments, `inheritCampaignAssets`,
`journeyStepId`). Claude's rationale (`languageReason`, `companyAnalysis`,
`formatRationale`, `targetingAdvice`). Delivery (`status`, unique `providerMessageId`,
unique `idempotencyKey`, `approvedAt/By`, `sentAt`, `deliveryEvents` JSON). Threading
(`inReplyToId` self-relation `EmailThread`, `receivedAt`, `raw`). Indexed on
`direction`, `status`, `companyId`, `toEmail`.

### `Suppression`
Permanent do-not-contact list, keyed by unique `email`, with `reason` (`bounce` /
`complaint` / `unsubscribe` / manual). Checked on every send.

### `Task`
Work assigned to Claude. `type`, `instructions`, `status`, `priority`, optional
campaign/opportunity links, **claim fields** (`claimToken`, `claimedAt`,
`claimExpiresAt`) that prevent double execution, `result` / `error`, timestamps,
`createdBy`. Has `logs` (`OperationLog`). Indexed on `status`, `priority`.

### `OperationLog`
Audit record of each real action: `tool`, `source`, `status`, `summary`, `detail`,
optional `taskId`. Indexed on `createdAt`, `tool`.

### `Briefing`
Executive briefing written by Claude (`title`, `content`, `highlights`, `period`).
Shown in the command center.

### `JourneyAction`
A scheduled delayed journey step: `opportunityId`, `campaignId`, `stepId`, `dueAt`,
`status` (`pending` / `done` / `failed` / `cancelled`), `triggeredBy`. The cron worker
executes due actions. Indexed on `(status, dueAt)`, `opportunityId`.

### `SocialPost`
Reviewable social content (TikTok first). `platform`, `kind`
(`slideshow`/`video`/`image`), `status` (`draft`/`ready`/`scheduled`/`published`/
`failed`), `title`, `caption`, `hashtags`, `media`, `scheduledAt`, `publishConfig`
(privacy + interaction options for auto-publish), `publishedAt`, `externalId` /
`externalUrl`, soft links (`companyId` / `opportunityId` / `campaignId`, no FK),
`createdBy`. Indexed on `status`, `platform`, `createdAt`.

### `LandingPage`
Native landing pages hosted at `/landing/<slug>`. `slug` (unique), `title`,
`status` (`draft`/`published`), `html` (page body — Claude/founder-authored, sanitised
on public render), `seoTitle`, `seoDescription`, `guideVersion` (Landing Design Guide
version it was built against), `views`, `campaignId` (FK → Campaign, `onDelete: SetNull`),
`publishedAt`. Indexed on `status`, `campaignId`.

## Migrations

Ordered (see `prisma/migrations/`): `init` → offerings → opportunities/tasks/activity →
email rationale & media → company maps URL → opportunity outcome reason → email
templates → contact channels & attachments → company qualification → email signature →
campaign default assets → marketing journey → journey action → company archive →
social post → tiktok settings → social publish config → normalize company text.

Create a new migration with `npm run prisma:migrate -- --name <name>`; it is applied in
production by `prisma migrate deploy` on deploy. **Migrations are additive** — the
production database is migrated forward on each release.
