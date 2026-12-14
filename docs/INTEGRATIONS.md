# Integrations & Channels

The platform connects to external channels. In Settings, the **"التكاملات والقنوات"**
(Integrations) hub shows the live connection status of each one.

## Resend (email)
- Env: `RESEND_API_KEY`, `RESEND_FROM`, optional `RESEND_REPLY_TO`
  (`RESEND_WEBHOOK_SECRET` for webhooks). Without them, drafting and approval work but
  sending is disabled.
- Delivery webhook: `https://isales.nx.sa/api/webhooks/resend` (Svix-signed). For
  inbound mail, enable Resend Inbound and route it to the same webhook.
- **DNS setup** is guided in Settings → الإرسال والردود → "إعداد نطاق Resend (سجلات DNS)":
  the sending domain (`sendingDomain`) and reply subdomain (`replyDomain`) are stored in
  `Setting.resendSettings`, and the page renders the record set computed from them — SPF
  (`send.<domain>`), DKIM (`resend._domainkey.<domain>`), DMARC (`_dmarc.<domain>`), the
  feedback MX, and the inbound MX on the reply subdomain. DKIM and the exact MX targets
  are unique per domain and must be copied from the Resend dashboard (Domains → Records);
  the guide shows structure + fixed values only. (Forward-looking for multi-tenant: each
  workspace will set its own domain — see [future/SAAS.md](future/SAAS.md).)
- See [EMAIL.md](EMAIL.md) for the full pipeline and compliance.

## Cloudflare R2 (media storage)
- S3-compatible object storage for email/social **media and attachments**, which must
  be served from a **public URL** (Resend attaches by URL; social platforms pull media
  by URL).
- Env: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`,
  `R2_PUBLIC_URL` (the public base, e.g. a custom domain or `pub-xxxx.r2.dev`).
- Client: `src/lib/storage/r2.ts`; upload route: `/api/upload`.

## TikTok (social posting + analytics)
A full integration with TikTok for Developers (Login Kit + Content Posting + Display
API). Service: `src/lib/services/tiktok.ts`; routes: `/api/tiktok/auth`,
`/api/tiktok/callback`, `/api/webhooks/tiktok`.

- **Env:** `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` (plus `APP_URL`). Tokens are
  stored in `Setting.tiktokSettings` and auto-refreshed.
- **OAuth connect** with CSRF protection; the Settings/TikTok card shows the connected
  account, scopes, follower/like stats, and the account's privacy options.
- **Scopes** requested: `user.info.basic`, `user.info.profile`, `user.info.stats`,
  `video.list`, `video.upload`, `video.publish`.
- **Publishing:** inbox **draft** (`video.upload`, review-friendly, works before TikTok
  app review) or **direct post** (`video.publish`), with privacy level and
  comment/duet/stitch options; supports video and photo/slideshow (media pulled from
  R2 URLs). Publish status is polled; a webhook marks completion.
- **Analytics:** the "أداء الحساب" tab reads the account's own posts
  (views/likes/comments/shares) via the Display API.
- **Webhooks:** `/api/webhooks/tiktok` handles publish-completion and
  authorization-removed (which disconnects and prompts reconnection).
- **Setup & app-review notes:** domain verification is required (the app and the R2
  media domain), and public direct posting requires passing TikTok's app audit; before
  that, the inbox-draft mode works and direct posts are restricted to private.

## WhatsApp (manual today)
Outreach is manual via `wa.me` deep links. A WhatsApp version of a message can be
**generated from the opportunity's email** (merge tags resolved, HTML converted to
clean WhatsApp text, media as clickable links). Service: `src/lib/services/whatsapp.ts`.
There is **no delivery tracking** — the official WhatsApp Business API (tracking +
scheduling + true media attachment) is a later phase.

## Claude (MCP)
The reasoning engine. See [MCP.md](MCP.md). Connected via a token-in-URL custom
connector; status shown in the Integrations hub (`MCP_TOKEN` present).

## Note on social publishing alternatives
Managed multi-platform posting APIs (e.g. upload-post, Ayrshare) and Buffer were
evaluated as ways to publish without each platform's own app review. Buffer also offers
an MCP connector that Claude can use directly. None of these is built into the platform;
the direct TikTok integration is what ships today. See the git history and
[future/SAAS.md](future/SAAS.md) context for the discussion.
