import { prisma } from "@/lib/prisma";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { encryptJson, decryptJson, maskedSecretState, encryptSecret } from "@/lib/secret-box";
import { logActivity } from "./activity";
import { logOperation } from "./logger";

/** WhatsApp provider layer (owner decision 2026-12-29): Meta WhatsApp Cloud
 *  API direct on NX's own account is primary (Meta fees only, no BSP
 *  subscription); 360dialog sits behind the same interface as a ready
 *  alternative. DEFAULT IS DISABLED + MANUAL: journey WhatsApp steps stay
 *  owner tasks with ready text + wa.me link until the owner enables a
 *  provider with his account credentials. No number activation, no real
 *  sending, and no subscription happens from this code by itself.
 *
 *  Rules enforced here for every provider send:
 *  - explicit opt-in per phone (WhatsAppOptIn), opt-out stops immediately;
 *  - 24-hour customer-service window: free text only inside it, an approved
 *    template is required outside it;
 *  - every message + delivery state (sent/delivered/read/failed) is logged,
 *    states arrive via the signed Meta webhook. */

export type WhatsAppProviderKind = "meta" | "dialog360" | "demo";
export type WhatsAppMode = "manual" | "demo" | "live";

export interface WhatsAppProvider {
  kind: WhatsAppProviderKind;
  testConnection(): Promise<{ ok: boolean; detail: string }>;
  sendText(to: string, body: string): Promise<{ ok: boolean; providerMessageId?: string; error?: string }>;
  sendTemplate(to: string, templateName: string, language: string, params?: string[]): Promise<{ ok: boolean; providerMessageId?: string; error?: string }>;
  listTemplates(): Promise<{ ok: boolean; templates?: { name: string; language: string; status: string; category?: string }[]; error?: string }>;
  createTemplate(input: { name: string; language: string; category: string; body: string }): Promise<{ ok: boolean; externalId?: string; status?: string; error?: string }>;
}

export type WhatsAppFetch = (url: string, init: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;
const defaultFetch: WhatsAppFetch = async (url, init) => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10000), redirect: "manual" });
  return { ok: res.ok, status: res.status, json: () => res.json().catch(() => ({})) };
};

export function normalizeWhatsAppPhone(phone: string): string {
  let digits = (phone || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("05")) digits = "966" + digits.slice(1);
  if (digits.startsWith("5") && digits.length === 9) digits = "966" + digits;
  return digits;
}

// ------------------------------------------------------------- demo provider
export const demoWhatsAppProvider: WhatsAppProvider = {
  kind: "demo",
  async testConnection() { return { ok: true, detail: "وضع تجريبي — ما فيه اتصال بـ Meta ولا إرسال فعلي" }; },
  async sendText() { return { ok: true, providerMessageId: `demo-wamid-${randomBytes(6).toString("hex")}` }; },
  async sendTemplate() { return { ok: true, providerMessageId: `demo-wamid-${randomBytes(6).toString("hex")}` }; },
  async listTemplates() { return { ok: true, templates: [] }; },
  async createTemplate() { return { ok: true, externalId: `demo-tpl-${randomBytes(4).toString("hex")}`, status: "PENDING" }; },
};

// ------------------------------------------------------------- Meta provider
export function metaCloudApiProvider(config: Record<string, any>, fetchFn: WhatsAppFetch = defaultFetch): WhatsAppProvider {
  const version = config.graphVersion || "v21.0";
  const base = `https://graph.facebook.com/${version}`;
  const headers = { Authorization: `Bearer ${config.accessToken ?? ""}`, "Content-Type": "application/json" };
  const configured = !!(config.accessToken && config.phoneNumberId);
  async function post(path: string, body: any) {
    const res = await fetchFn(`${base}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return { res, json };
  }
  return {
    kind: "meta",
    async testConnection() {
      if (!configured) return { ok: false, detail: "بيانات Meta ناقصة: accessToken وphoneNumberId مطلوبان من حساب شركتنا في Meta" };
      try {
        const res = await fetchFn(`${base}/${config.phoneNumberId}`, { method: "GET", headers });
        return res.ok
          ? { ok: true, detail: "اتصال Meta WhatsApp Cloud API ناجح" }
          : { ok: false, detail: `رفضت Meta الاتصال (HTTP ${res.status}) — راجِع التوكن وصلاحيات الرقم` };
      } catch (e: any) {
        return { ok: false, detail: `تعذّر الوصول إلى Meta: ${String(e?.message ?? "error").slice(0, 120)}` };
      }
    },
    async sendText(to, body) {
      if (!configured) return { ok: false, error: "meta_not_configured" };
      const { res, json } = await post(`/${config.phoneNumberId}/messages`, {
        messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { body },
      });
      return res.ok
        ? { ok: true, providerMessageId: json?.messages?.[0]?.id }
        : { ok: false, error: json?.error?.message || `http_${res.status}` };
    },
    async sendTemplate(to, templateName, language, params = []) {
      if (!configured) return { ok: false, error: "meta_not_configured" };
      const { res, json } = await post(`/${config.phoneNumberId}/messages`, {
        messaging_product: "whatsapp", recipient_type: "individual", to, type: "template",
        template: {
          name: templateName, language: { code: language },
          ...(params.length ? { components: [{ type: "body", parameters: params.map((p) => ({ type: "text", text: p })) }] } : {}),
        },
      });
      return res.ok
        ? { ok: true, providerMessageId: json?.messages?.[0]?.id }
        : { ok: false, error: json?.error?.message || `http_${res.status}` };
    },
    async listTemplates() {
      if (!config.wabaId || !config.accessToken) return { ok: false, error: "wabaId وaccessToken مطلوبان لقائمة القوالب" };
      const res = await fetchFn(`${base}/${config.wabaId}/message_templates?limit=100`, { method: "GET", headers });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: json?.error?.message || `http_${res.status}` };
      return { ok: true, templates: (json?.data ?? []).map((t: any) => ({ name: t.name, language: t.language, status: t.status, category: t.category })) };
    },
    async createTemplate(input) {
      if (!config.wabaId || !config.accessToken) return { ok: false, error: "wabaId وaccessToken مطلوبان لإنشاء قالب" };
      const { res, json } = await post(`/${config.wabaId}/message_templates`, {
        name: input.name, language: input.language, category: input.category,
        components: [{ type: "BODY", text: input.body }],
      });
      return res.ok
        ? { ok: true, externalId: json?.id, status: json?.status ?? "PENDING" }
        : { ok: false, error: json?.error?.message || `http_${res.status}` };
    },
  };
}

// ---------------------------------------------------------- 360dialog provider
export function dialog360Provider(config: Record<string, any>, fetchFn: WhatsAppFetch = defaultFetch): WhatsAppProvider {
  const base = "https://waba.360dialog.io/v1";
  const headers = { "D360-API-KEY": config.apiKey360 ?? config.apiKey ?? "", "Content-Type": "application/json" };
  const configured = !!(config.apiKey360 || config.apiKey);
  async function post(path: string, body: any) {
    const res = await fetchFn(`${base}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return { res, json };
  }
  return {
    kind: "dialog360",
    async testConnection() {
      if (!configured) return { ok: false, detail: "مفتاح 360dialog ناقص (apiKey360)" };
      try {
        const res = await fetchFn(`${base}/configs/templates`, { method: "GET", headers });
        return res.ok
          ? { ok: true, detail: "اتصال 360dialog ناجح" }
          : { ok: false, detail: `رفض 360dialog الاتصال (HTTP ${res.status})` };
      } catch (e: any) {
        return { ok: false, detail: `تعذّر الوصول إلى 360dialog: ${String(e?.message ?? "error").slice(0, 120)}` };
      }
    },
    async sendText(to, body) {
      if (!configured) return { ok: false, error: "dialog360_not_configured" };
      const { res, json } = await post("/messages", { recipient_type: "individual", to, type: "text", text: { body } });
      return res.ok
        ? { ok: true, providerMessageId: json?.messages?.[0]?.id }
        : { ok: false, error: json?.errors?.[0]?.title || `http_${res.status}` };
    },
    async sendTemplate(to, templateName, language, params = []) {
      if (!configured) return { ok: false, error: "dialog360_not_configured" };
      const { res, json } = await post("/messages", {
        recipient_type: "individual", to, type: "template",
        template: {
          namespace: config.templateNamespace ?? "", name: templateName, language: { policy: "deterministic", code: language },
          ...(params.length ? { components: [{ type: "body", parameters: params.map((p) => ({ type: "text", text: p })) }] } : {}),
        },
      });
      return res.ok
        ? { ok: true, providerMessageId: json?.messages?.[0]?.id }
        : { ok: false, error: json?.errors?.[0]?.title || `http_${res.status}` };
    },
    async listTemplates() {
      if (!configured) return { ok: false, error: "dialog360_not_configured" };
      const res = await fetchFn(`${base}/configs/templates`, { method: "GET", headers });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: `http_${res.status}` };
      const list = json?.waba_templates ?? json?.templates ?? [];
      return { ok: true, templates: list.map((t: any) => ({ name: t.name, language: t.language, status: t.status, category: t.category })) };
    },
    async createTemplate(input) {
      if (!configured) return { ok: false, error: "dialog360_not_configured" };
      const { res, json } = await post("/configs/templates", {
        name: input.name, language: input.language, category: input.category,
        components: [{ type: "BODY", text: input.body }],
      });
      return res.ok
        ? { ok: true, externalId: json?.id, status: json?.status ?? "PENDING" }
        : { ok: false, error: json?.errors?.[0]?.title || `http_${res.status}` };
    },
  };
}

// ------------------------------------------------------------------ settings
async function whatsappConfigRow() {
  return prisma.connectorConfig.upsert({ where: { provider: "whatsapp" }, create: { provider: "whatsapp", enabled: false, mode: "manual" }, update: {} });
}

export async function getWhatsAppSettings() {
  const row = await whatsappConfigRow();
  const cfg = decryptJson<Record<string, any>>(row.configEncrypted);
  const secret = (v: any) => maskedSecretState(encryptSecret(String(v ?? "")));
  return {
    enabled: row.enabled,
    mode: (row.mode === "live" || row.mode === "demo" ? row.mode : "manual") as WhatsAppMode,
    provider: (cfg.provider === "dialog360" ? "dialog360" : "meta") as "meta" | "dialog360",
    phoneNumberId: cfg.phoneNumberId ?? "",
    wabaId: cfg.wabaId ?? "",
    displayPhone: cfg.displayPhone ?? "",
    accessToken: secret(cfg.accessToken),
    appSecret: secret(cfg.appSecret),
    verifyToken: secret(cfg.verifyToken),
    apiKey360: secret(cfg.apiKey360),
    lastTestAt: row.lastTestAt, lastTestOk: row.lastTestOk, lastError: row.lastError,
    note: "الافتراضي معطّل ويدوي: مهمة ونص جاهز ورابط wa.me. التفعيل الحي بقرار المالك وبيانات حساب Meta فقط.",
  };
}

/** Save settings. Secrets merge (empty keeps stored). Live mode requires
 *  the chosen provider's credentials — and still sends nothing until a
 *  journey step or owner action uses it with opt-in. */
export async function saveWhatsAppSettings(patch: {
  enabled?: boolean; mode?: WhatsAppMode; provider?: "meta" | "dialog360";
  phoneNumberId?: string; wabaId?: string; displayPhone?: string;
  accessToken?: string; appSecret?: string; verifyToken?: string; apiKey360?: string;
}) {
  const row = await whatsappConfigRow();
  const cfg = decryptJson<Record<string, any>>(row.configEncrypted);
  const next = { ...cfg };
  for (const k of ["provider", "phoneNumberId", "wabaId", "displayPhone", "accessToken", "appSecret", "verifyToken", "apiKey360"] as const) {
    if (patch[k] !== undefined && patch[k] !== "") next[k] = patch[k];
  }
  const mode = patch.mode ?? (row.mode as WhatsAppMode);
  const provider = next.provider === "dialog360" ? "dialog360" : "meta";
  if (mode === "live") {
    if (provider === "meta" && (!next.accessToken || !next.phoneNumberId)) {
      return { ok: false as const, error: "الوضع الحي عبر Meta يحتاج accessToken وphoneNumberId من حساب شركتنا — أو خله يدوي/تجريبي" };
    }
    if (provider === "dialog360" && !next.apiKey360) {
      return { ok: false as const, error: "الوضع الحي عبر 360dialog يحتاج apiKey360 — أو خله يدوي/تجريبي" };
    }
  }
  await prisma.connectorConfig.update({
    where: { provider: "whatsapp" },
    data: { enabled: patch.enabled ?? row.enabled, mode, configEncrypted: encryptJson(next) },
  });
  await logOperation({ tool: "whatsapp.settings", source: "ui", summary: `إعدادات واتساب: ${mode} عبر ${provider}${patch.enabled ? " (مفعّل)" : ""}` }).catch(() => {});
  return { ok: true as const, settings: await getWhatsAppSettings() };
}

export async function resolveWhatsAppProvider(fetchFn: WhatsAppFetch = defaultFetch): Promise<{
  mode: WhatsAppMode; enabled: boolean; provider: WhatsAppProvider | null; config: Record<string, any>;
}> {
  const row = await whatsappConfigRow();
  const cfg = decryptJson<Record<string, any>>(row.configEncrypted);
  const mode = (row.mode === "live" || row.mode === "demo" ? row.mode : "manual") as WhatsAppMode;
  if (!row.enabled || mode === "manual") return { mode: "manual", enabled: row.enabled, provider: null, config: cfg };
  if (mode === "demo") return { mode, enabled: true, provider: demoWhatsAppProvider, config: cfg };
  const provider = cfg.provider === "dialog360" ? dialog360Provider(cfg, fetchFn) : metaCloudApiProvider(cfg, fetchFn);
  return { mode, enabled: true, provider, config: cfg };
}

export async function testWhatsAppConnection(fetchFn: WhatsAppFetch = defaultFetch) {
  const { mode, provider } = await resolveWhatsAppProvider(fetchFn);
  if (!provider) {
    return { ok: true, mode: "manual" as const, detail: "الوضع اليدوي مفعّل: مهمة ونص جاهز ورابط wa.me — ما فيه مزود للاختبار" };
  }
  const res = await provider.testConnection();
  await prisma.connectorConfig.update({
    where: { provider: "whatsapp" },
    data: { lastTestAt: new Date(), lastTestOk: res.ok, lastError: res.ok ? null : res.detail },
  }).catch(() => {});
  return { ok: res.ok, mode, detail: res.detail };
}

// -------------------------------------------------------------------- opt-in
export async function setWhatsAppOptIn(phone: string, optedIn: boolean, opts: {
  source?: string; companyId?: string; contactId?: string;
} = {}) {
  const normalized = normalizeWhatsAppPhone(phone);
  if (normalized.length < 11) return { ok: false as const, error: "رقم واتساب غير صالح" };
  const now = new Date();
  const row = await prisma.whatsAppOptIn.upsert({
    where: { phone: normalized },
    create: {
      phone: normalized, status: optedIn ? "opted_in" : "opted_out",
      source: opts.source ?? "manual", companyId: opts.companyId ?? null, contactId: opts.contactId ?? null,
      optedInAt: optedIn ? now : null, optedOutAt: optedIn ? null : now,
    },
    update: {
      status: optedIn ? "opted_in" : "opted_out", source: opts.source ?? "manual",
      ...(opts.companyId ? { companyId: opts.companyId } : {}),
      ...(opts.contactId ? { contactId: opts.contactId } : {}),
      optedInAt: optedIn ? now : undefined, optedOutAt: optedIn ? null : now,
    },
  });
  if (!optedIn) {
    // Immediate stop: cancel pending WhatsApp channel tasks for the company.
    if (row.companyId) {
      await prisma.journeyTask.updateMany({
        where: { companyId: row.companyId, channel: "whatsapp", status: { in: ["pending", "snoozed"] } },
        data: { status: "cancelled", cancelledAt: now, cancelReason: "ألغى موافقة واتساب" },
      }).catch(() => {});
    }
  }
  return { ok: true as const, optIn: row };
}

export async function getWhatsAppOptIn(phone: string) {
  return prisma.whatsAppOptIn.findUnique({ where: { phone: normalizeWhatsAppPhone(phone) } }).catch(() => null);
}

export async function listWhatsAppOptIns(opts: { status?: string; take?: number } = {}) {
  const where: any = {};
  if (opts.status) where.status = opts.status;
  return prisma.whatsAppOptIn.findMany({ where, orderBy: { updatedAt: "desc" }, take: Math.min(opts.take ?? 100, 200) });
}

/** 24h customer-service window: last inbound WhatsApp message within 24h. */
export async function whatsappWindowOpen(phone: string, now = new Date()): Promise<boolean> {
  const last = await prisma.whatsAppMessage.findFirst({
    where: { phone: normalizeWhatsAppPhone(phone), direction: "inbound" },
    orderBy: { createdAt: "desc" }, select: { createdAt: true },
  }).catch(() => null);
  return !!last && now.getTime() - last.createdAt.getTime() < 24 * 3600000;
}

// ---------------------------------------------------------------------- send
/** Send via the configured provider with every rule enforced. In manual
 *  mode this refuses and the caller falls back to the owner task + wa.me. */
export async function sendWhatsAppMessage(input: {
  phone: string; body?: string; templateName?: string; templateLanguage?: string; templateParams?: string[];
  companyId?: string | null; contactId?: string | null; opportunityId?: string | null;
  campaignId?: string | null; stepId?: string | null;
}, fetchFn: WhatsAppFetch = defaultFetch, now = new Date()) {
  const phone = normalizeWhatsAppPhone(input.phone);
  if (phone.length < 11) return { ok: false as const, error: "رقم واتساب غير صالح", fallback: "manual" as const };
  const { mode, provider } = await resolveWhatsAppProvider(fetchFn);
  if (!provider) {
    return { ok: false as const, error: "واتساب على الوضع اليدوي — مهمة ونص جاهز ورابط wa.me للمالك", fallback: "manual" as const };
  }
  const optIn = await getWhatsAppOptIn(phone);
  if (optIn?.status !== "opted_in") {
    return { ok: false as const, error: "ما فيه موافقة واتساب صريحة لهذا الرقم — الإرسال عبر المزود ممنوع بدون opt-in", fallback: "manual" as const };
  }
  const windowOpen = await whatsappWindowOpen(phone, now);
  const useTemplate = !windowOpen || !!input.templateName;
  if (useTemplate && !input.templateName) {
    return { ok: false as const, error: "خارج نافذة 24 ساعة — لازم قالب معتمد للإرسال عبر المزود", fallback: "manual" as const };
  }
  if (!useTemplate && !input.body?.trim()) {
    return { ok: false as const, error: "نص الرسالة مطلوب داخل نافذة 24 ساعة", fallback: "manual" as const };
  }
  if (useTemplate) {
    const tpl = await prisma.whatsAppTemplate.findFirst({
      where: { name: input.templateName, language: input.templateLanguage ?? "ar" },
    }).catch(() => null);
    if (mode === "live" && tpl && tpl.status !== "APPROVED") {
      return { ok: false as const, error: `القالب «${input.templateName}» حالته ${tpl.status} — الإرسال الحي بقالب معتمد فقط`, fallback: "manual" as const };
    }
  }
  const log = await prisma.whatsAppMessage.create({
    data: {
      direction: "outbound", phone, provider: provider.kind,
      kind: useTemplate ? "template" : "text", templateName: useTemplate ? input.templateName : null,
      body: input.body ?? "", status: "queued",
      companyId: input.companyId ?? optIn.companyId ?? null,
      contactId: input.contactId ?? optIn.contactId ?? null,
      opportunityId: input.opportunityId ?? null, campaignId: input.campaignId ?? null, stepId: input.stepId ?? null,
    },
  });
  const res = useTemplate
    ? await provider.sendTemplate(phone, input.templateName!, input.templateLanguage ?? "ar", input.templateParams ?? [])
    : await provider.sendText(phone, input.body!.trim());
  await prisma.whatsAppMessage.update({
    where: { id: log.id },
    data: {
      status: res.ok ? "sent" : "failed",
      providerMessageId: res.providerMessageId ?? null,
      error: res.ok ? null : (res.error ?? "send_failed"),
    },
  }).catch(() => {});
  await logOperation({
    tool: "whatsapp.send", source: "system", status: res.ok ? "ok" : "error",
    summary: `واتساب عبر ${provider.kind} (${mode}) إلى ${phone}: ${res.ok ? "أُرسلت" : `فشلت (${res.error})`}`,
  }).catch(() => {});
  return res.ok
    ? { ok: true as const, messageId: log.id, providerMessageId: res.providerMessageId, mode, provider: provider.kind }
    : { ok: false as const, error: res.error ?? "send_failed", fallback: "manual" as const, messageId: log.id };
}

export async function listWhatsAppMessages(opts: { phone?: string; companyId?: string; status?: string; take?: number } = {}) {
  const where: any = {};
  if (opts.phone) where.phone = normalizeWhatsAppPhone(opts.phone);
  if (opts.companyId) where.companyId = opts.companyId;
  if (opts.status) where.status = opts.status;
  return prisma.whatsAppMessage.findMany({ where, orderBy: { createdAt: "desc" }, take: Math.min(opts.take ?? 100, 200) });
}

// ----------------------------------------------------------------- templates
export async function listWhatsAppTemplates(fetchFn: WhatsAppFetch = defaultFetch) {
  const local = await prisma.whatsAppTemplate.findMany({ orderBy: [{ status: "asc" }, { name: "asc" }] });
  return { templates: local };
}

/** Pull template list/status from the provider into the local registry. */
export async function syncWhatsAppTemplates(fetchFn: WhatsAppFetch = defaultFetch) {
  const { mode, provider } = await resolveWhatsAppProvider(fetchFn);
  if (!provider) return { ok: false as const, error: "الوضع اليدوي — ما فيه مزود لمزامنة القوالب" };
  const res = await provider.listTemplates();
  if (!res.ok) return { ok: false as const, error: res.error ?? "فشلت مزامنة القوالب" };
  for (const t of res.templates ?? []) {
    await prisma.whatsAppTemplate.upsert({
      where: { provider_name_language: { provider: provider.kind, name: t.name, language: t.language } },
      create: { provider: provider.kind, name: t.name, language: t.language, status: t.status, category: t.category ?? "MARKETING" },
      update: { status: t.status, category: t.category ?? undefined },
    }).catch(() => {});
  }
  return { ok: true as const, mode, synced: (res.templates ?? []).length };
}

export async function createWhatsAppTemplate(input: {
  name: string; language?: string; category?: string; body: string;
}, fetchFn: WhatsAppFetch = defaultFetch) {
  const name = (input.name || "").trim().toLowerCase();
  if (!/^[a-z0-9_]{1,512}$/.test(name)) {
    return { ok: false as const, error: "اسم القالب بحروف إنجليزية صغيرة وأرقام وشرطة سفلية فقط (قاعدة Meta)" };
  }
  if (!input.body?.trim()) return { ok: false as const, error: "نص القالب مطلوب" };
  const language = input.language ?? "ar";
  const category = ["MARKETING", "UTILITY", "AUTHENTICATION"].includes(input.category ?? "") ? input.category! : "MARKETING";
  const { provider } = await resolveWhatsAppProvider(fetchFn);
  let externalId: string | undefined;
  let status = "PENDING";
  let providerKind = "manual";
  if (provider) {
    const res = await provider.createTemplate({ name, language, category, body: input.body.trim() });
    if (!res.ok) return { ok: false as const, error: res.error ?? "رفض المزود إنشاء القالب" };
    externalId = res.externalId; status = res.status ?? "PENDING"; providerKind = provider.kind;
  }
  const template = await prisma.whatsAppTemplate.upsert({
    where: { provider_name_language: { provider: providerKind, name, language } },
    create: { provider: providerKind, name, language, category, body: input.body.trim(), status, externalId: externalId ?? null },
    update: { category, body: input.body.trim(), status, externalId: externalId ?? undefined },
  });
  return { ok: true as const, template };
}

// ------------------------------------------------------------------- webhook
/** Meta webhook verification handshake (GET): echo challenge when the
 *  verify token matches the stored one. */
export async function verifyWhatsAppWebhook(mode: string | null, token: string | null, challenge: string | null) {
  const row = await whatsappConfigRow();
  const cfg = decryptJson<Record<string, any>>(row.configEncrypted);
  const expected = cfg.verifyToken || process.env.WHATSAPP_VERIFY_TOKEN || "";
  if (mode !== "subscribe" || !expected || !token || !challenge) return { ok: false as const };
  const a = Buffer.from(token), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false as const };
  return { ok: true as const, challenge };
}

/** X-Hub-Signature-256 check with the Meta app secret. Without a configured
 *  secret the webhook refuses everything (never open by default). */
export async function verifyWhatsAppSignature(rawBody: string, signature: string | null): Promise<boolean> {
  const row = await whatsappConfigRow();
  const cfg = decryptJson<Record<string, any>>(row.configEncrypted);
  const secret = cfg.appSecret || process.env.WHATSAPP_APP_SECRET || "";
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const given = signature.replace(/^sha256=/, "").trim();
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

const OPT_OUT_RE = /^(stop|unsubscribe|إلغاء|الغاء|أوقف|اوقف|لا ترسل|توقف)/i;

/** Apply a Meta webhook payload: delivery states update the log; inbound
 *  messages open the 24h window, honour opt-out immediately, and stop
 *  automated chasing for the matched company (a human replied). */
export async function applyWhatsAppWebhook(payload: any) {
  let statuses = 0, inbound = 0, optOuts = 0;
  const entries = Array.isArray(payload?.entry) ? payload.entry : [];
  for (const entry of entries) {
    for (const change of entry?.changes ?? []) {
      const value = change?.value ?? {};
      for (const st of value.statuses ?? []) {
        if (!st.id || !st.status) continue;
        const res = await prisma.whatsAppMessage.updateMany({
          where: { providerMessageId: st.id },
          data: {
            status: st.status,
            error: st.errors?.[0]?.title ?? st.errors?.[0]?.message ?? undefined,
          },
        }).catch(() => ({ count: 0 }));
        statuses += res.count;
      }
      for (const msg of value.messages ?? []) {
        const phone = normalizeWhatsAppPhone(msg.from ?? "");
        if (!phone) continue;
        const text = msg.text?.body ?? msg.button?.text ?? "";
        const company = await prisma.company.findFirst({
          where: { OR: [{ whatsapp: { contains: phone.slice(-9) } }, { mobile: { contains: phone.slice(-9) } }, { phone: { contains: phone.slice(-9) } }] },
          select: { id: true },
        }).catch(() => null);
        await prisma.whatsAppMessage.create({
          data: {
            direction: "inbound", phone, provider: "meta", kind: msg.type ?? "text",
            body: text, status: "received", providerMessageId: msg.id ?? null,
            companyId: company?.id ?? null,
          },
        }).catch(() => null);
        inbound++;
        if (OPT_OUT_RE.test(text.trim())) {
          await setWhatsAppOptIn(phone, false, { source: "webhook", companyId: company?.id });
          optOuts++;
        }
        if (company?.id) {
          const { stopCompanyJourneys } = await import("./journey");
          await stopCompanyJourneys(company.id, "ردّ واتساب").catch(() => 0);
          const { cancelChannelTasksFor } = await import("./channel-tasks");
          await cancelChannelTasksFor({ companyId: company.id, reason: "ردّ واتساب" }).catch(() => 0);
          const { exitNurtureForCompany } = await import("./subscribers");
          await exitNurtureForCompany(company.id, "replied").catch(() => 0);
          await logActivity({ type: "followup", summary: `ردّ واتساب وارد: ${text.slice(0, 120)}`, companyId: company.id, source: "system" }).catch(() => {});
        }
      }
    }
  }
  await logOperation({ tool: "webhook.whatsapp", source: "system", summary: `Webhook واتساب: ${statuses} حالة تسليم، ${inbound} رسالة واردة، ${optOuts} إلغاء موافقة` }).catch(() => {});
  return { ok: true, statuses, inbound, optOuts };
}
