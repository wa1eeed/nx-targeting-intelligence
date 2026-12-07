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
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  nodeEnv: process.env.NODE_ENV ?? "development",
};

export function assertServerSecrets() {
  const missing: string[] = [];
  if (!env.authSecret || env.authSecret.length < 16) missing.push("AUTH_SECRET");
  if (!env.adminEmail) missing.push("ADMIN_EMAIL");
  if (!env.adminPassword) missing.push("ADMIN_PASSWORD");
  if (!env.mcpToken) missing.push("MCP_TOKEN");
  return missing;
}
