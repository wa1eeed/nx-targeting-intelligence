// Centralised env access with light validation. Avoids throwing at import time
// so the app and `next build` work even before all values are set.

export const env = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  authSecret: process.env.AUTH_SECRET ?? "",
  adminEmail: process.env.ADMIN_EMAIL ?? "",
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
  mcpToken: process.env.MCP_TOKEN ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  resendFrom: process.env.RESEND_FROM ?? "",
  resendReplyTo: process.env.RESEND_REPLY_TO ?? "",
  resendWebhookSecret: process.env.RESEND_WEBHOOK_SECRET ?? "",
  // Shared secret protecting the internal /api/cron/journey endpoint that the
  // scheduler worker calls every minute.
  cronSecret: process.env.CRON_SECRET ?? "",
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  nodeEnv: process.env.NODE_ENV ?? "development",
  // Cloudflare R2 (S3-compatible) for hosting email media & attachments.
  r2AccountId: process.env.R2_ACCOUNT_ID ?? "",
  r2AccessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
  r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
  r2Bucket: process.env.R2_BUCKET ?? "",
  // Public base URL that serves the bucket (r2.dev domain or a custom domain),
  // e.g. https://media.nx.sa or https://pub-xxxx.r2.dev
  r2PublicUrl: process.env.R2_PUBLIC_URL ?? "",
  // TikTok for Developers app (Login Kit + Content Posting API).
  tiktokClientKey: process.env.TIKTOK_CLIENT_KEY ?? "",
  tiktokClientSecret: process.env.TIKTOK_CLIENT_SECRET ?? "",
};

export function assertServerSecrets() {
  const missing: string[] = [];
  if (!env.authSecret || env.authSecret.length < 16) missing.push("AUTH_SECRET");
  if (!env.adminEmail) missing.push("ADMIN_EMAIL");
  if (!env.adminPassword) missing.push("ADMIN_PASSWORD");
  if (!env.mcpToken) missing.push("MCP_TOKEN");
  return missing;
}
