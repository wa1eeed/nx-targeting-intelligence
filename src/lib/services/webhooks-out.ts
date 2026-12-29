import { prisma } from "@/lib/prisma";
import { createHmac, randomBytes } from "crypto";
import { encryptSecret, decryptSecret, maskedSecretState } from "@/lib/secret-box";
import { webhookBackoffMinutes, WEBHOOK_MAX_ATTEMPTS } from "@/lib/growth-complete";
import { logOperation } from "./logger";

/** Outgoing webhooks: endpoints with encrypted signing secrets, a delivery
 *  log, exponential-backoff retries, and a test send. Fetch is injectable
 *  for tests; production uses global fetch with an 8s timeout. */

export type WebhookFetch = (url: string, init: any) => Promise<{ ok: boolean; status: number }>;
const defaultFetch: WebhookFetch = async (url, init) => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000), redirect: "manual" });
  return { ok: res.ok, status: res.status };
};

function validateUrl(url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return "رابط Webhook غير صالح"; }
  const isLocal = ["localhost", "127.0.0.1"].includes(u.hostname);
  if (u.protocol !== "https:" && !(isLocal && u.protocol === "http:")) {
    return "رابط Webhook لازم يكون https (http مسموح لـ localhost للتجربة فقط)";
  }
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(u.hostname)) {
    return "رابط Webhook على شبكة داخلية ممنوع";
  }
  return null;
}

function publicEndpoint(e: any) {
  return {
    id: e.id, name: e.name, url: e.url, events: e.events, enabled: e.enabled,
    secret: maskedSecretState(e.secretEncrypted),
    lastStatus: e.lastStatus, lastError: e.lastError,
    createdAt: e.createdAt, updatedAt: e.updatedAt,
  };
}

export async function createWebhookEndpoint(input: { name: string; url: string; events?: string[]; secret?: string }) {
  if (!input.name?.trim()) return { ok: false as const, error: "اسم نقطة Webhook مطلوب" };
  const urlError = validateUrl(input.url || "");
  if (urlError) return { ok: false as const, error: urlError };
  const secret = input.secret?.trim() || randomBytes(24).toString("hex");
  const row = await prisma.webhookEndpoint.create({
    data: {
      name: input.name.trim(), url: input.url.trim(),
      secretEncrypted: encryptSecret(secret), events: (input.events ?? []) as any,
    },
  });
  // Secret is returned ONCE at creation so the receiver can verify signatures.
  return { ok: true as const, endpoint: publicEndpoint(row), secretOnce: secret };
}

export async function listWebhookEndpoints() {
  const rows = await prisma.webhookEndpoint.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(publicEndpoint);
}

export async function updateWebhookEndpoint(id: string, patch: { name?: string; url?: string; events?: string[]; enabled?: boolean; secret?: string }) {
  const data: any = {};
  if (patch.name !== undefined) data.name = patch.name.trim();
  if (patch.url !== undefined) {
    const err = validateUrl(patch.url);
    if (err) return { ok: false as const, error: err };
    data.url = patch.url.trim();
  }
  if (patch.events !== undefined) data.events = patch.events;
  if (patch.enabled !== undefined) data.enabled = patch.enabled;
  if (patch.secret !== undefined && patch.secret.trim()) data.secretEncrypted = encryptSecret(patch.secret.trim());
  const row = await prisma.webhookEndpoint.update({ where: { id }, data }).catch(() => null);
  return row ? { ok: true as const, endpoint: publicEndpoint(row) } : { ok: false as const, error: "غير موجود" };
}

export async function deleteWebhookEndpoint(id: string) {
  const res = await prisma.webhookEndpoint.deleteMany({ where: { id } });
  return { ok: res.count > 0 };
}

async function attemptDelivery(deliveryId: string, fetchFn: WebhookFetch, now = new Date()) {
  const delivery = await prisma.webhookDelivery.findUnique({ where: { id: deliveryId }, include: { endpoint: true } });
  if (!delivery || delivery.status === "delivered" || delivery.status === "dead") return { ok: false, status: delivery?.status ?? "missing" };
  const body = JSON.stringify({ event: delivery.event, at: now.toISOString(), payload: delivery.payload });
  const secret = decryptSecret(delivery.endpoint.secretEncrypted);
  const signature = secret ? createHmac("sha256", secret).update(body).digest("hex") : "";
  const attempts = delivery.attempts + 1;
  try {
    const res = await fetchFn(delivery.endpoint.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "iSales-Webhook/1.0", ...(signature ? { "X-iSales-Signature": `sha256=${signature}` } : {}) },
      body,
    });
    if (res.ok) {
      await prisma.webhookDelivery.update({ where: { id: deliveryId }, data: { status: "delivered", attempts, responseStatus: res.status, lastError: null, nextRetryAt: null } });
      await prisma.webhookEndpoint.update({ where: { id: delivery.endpointId }, data: { lastStatus: "delivered", lastError: null } }).catch(() => {});
      return { ok: true, status: "delivered" };
    }
    throw Object.assign(new Error(`http_${res.status}`), { status: res.status });
  } catch (e: any) {
    const dead = attempts >= WEBHOOK_MAX_ATTEMPTS;
    await prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        status: dead ? "dead" : "failed", attempts,
        responseStatus: e?.status ?? null, lastError: String(e?.message ?? "error").slice(0, 500),
        nextRetryAt: dead ? null : new Date(now.getTime() + webhookBackoffMinutes(attempts) * 60000),
      },
    });
    await prisma.webhookEndpoint.update({ where: { id: delivery.endpointId }, data: { lastStatus: dead ? "dead" : "failed", lastError: String(e?.message ?? "error").slice(0, 500) } }).catch(() => {});
    return { ok: false, status: dead ? "dead" : "failed" };
  }
}

/** Dispatch an event to every enabled subscribed endpoint (empty events = all). */
export async function dispatchWebhookEvent(event: string, payload: unknown, fetchFn: WebhookFetch = defaultFetch) {
  const endpoints = await prisma.webhookEndpoint.findMany({ where: { enabled: true } }).catch(() => []);
  const targets = endpoints.filter((e) => {
    const events = Array.isArray(e.events) ? (e.events as string[]) : [];
    return events.length === 0 || events.includes(event);
  });
  const results: { endpointId: string; deliveryId: string; status: string }[] = [];
  for (const endpoint of targets) {
    const delivery = await prisma.webhookDelivery.create({
      data: { endpointId: endpoint.id, event, payload: (payload ?? {}) as any },
    });
    const res = await attemptDelivery(delivery.id, fetchFn);
    results.push({ endpointId: endpoint.id, deliveryId: delivery.id, status: res.status });
  }
  return { dispatched: results.length, results };
}

export async function testWebhookEndpoint(id: string, fetchFn: WebhookFetch = defaultFetch) {
  const endpoint = await prisma.webhookEndpoint.findUnique({ where: { id } });
  if (!endpoint) return { ok: false as const, error: "غير موجود" };
  const delivery = await prisma.webhookDelivery.create({
    data: { endpointId: id, event: "test.ping", payload: { message: "اختبار اتصال من iSales" } as any },
  });
  const res = await attemptDelivery(delivery.id, fetchFn);
  await logOperation({ tool: "webhook.test", source: "ui", summary: `اختبار Webhook «${endpoint.name}»: ${res.status}` }).catch(() => {});
  return { ok: res.ok, deliveryId: delivery.id, status: res.status };
}

/** Cron entry: retry due failed deliveries with backoff. */
export async function processDueWebhookDeliveries(now = new Date(), fetchFn: WebhookFetch = defaultFetch) {
  const due = await prisma.webhookDelivery.findMany({
    where: { status: "failed", nextRetryAt: { lte: now } }, select: { id: true }, take: 50,
  }).catch(() => []);
  let delivered = 0;
  for (const d of due) {
    const res = await attemptDelivery(d.id, fetchFn, now).catch(() => ({ ok: false }));
    if (res.ok) delivered++;
  }
  return { retried: due.length, delivered };
}

export async function listWebhookDeliveries(opts: { endpointId?: string; status?: string; take?: number } = {}) {
  const where: any = {};
  if (opts.endpointId) where.endpointId = opts.endpointId;
  if (opts.status) where.status = opts.status;
  return prisma.webhookDelivery.findMany({ where, orderBy: { createdAt: "desc" }, take: Math.min(opts.take ?? 100, 200) });
}
