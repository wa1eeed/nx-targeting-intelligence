import { prisma } from "@/lib/prisma";
import { encryptJson, decryptJson, maskedSecretState, encryptSecret } from "@/lib/secret-box";
import { getHotCompanies } from "./growth";
import { logOperation } from "./logger";

/** External connectors (Brevo / HubSpot / Zoho) + phone/calendar config.
 *  Secrets are AES-256-GCM encrypted at rest and never returned — surfaces
 *  see masked state only. Demo mode (default, no keys) simulates test/sync
 *  honestly; live mode calls the provider API. Sync moves INTERESTED
 *  companies only (hot/warm), capped, never the whole database. */

export const CONNECTOR_PROVIDERS = ["brevo", "hubspot", "zoho", "phone", "calendar"] as const;
export type ConnectorProvider = (typeof CONNECTOR_PROVIDERS)[number];
export const CONNECTOR_LABEL: Record<string, string> = {
  brevo: "Brevo", hubspot: "HubSpot", zoho: "Zoho CRM", phone: "مزود الهاتف", calendar: "التقويم",
};

export type ConnectorFetch = (url: string, init: any) => Promise<{ ok: boolean; status: number; json?: () => Promise<any> }>;
const defaultFetch: ConnectorFetch = async (url, init) => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10000), redirect: "manual" });
  return { ok: res.ok, status: res.status, json: () => res.json().catch(() => ({})) };
};

async function getOrCreate(provider: string) {
  return prisma.connectorConfig.upsert({
    where: { provider }, create: { provider }, update: {},
  });
}

function publicConfig(row: any) {
  const cfg = decryptJson<Record<string, any>>(row.configEncrypted);
  const secretFields = ["apiKey", "accessToken", "clientSecret", "password"];
  const masked: Record<string, any> = {};
  for (const [k, v] of Object.entries(cfg)) {
    masked[k] = secretFields.includes(k) ? maskedSecretState(encryptSecret(String(v ?? ""))) : v;
  }
  return {
    provider: row.provider, label: CONNECTOR_LABEL[row.provider] ?? row.provider,
    enabled: row.enabled, mode: row.mode, config: masked,
    hasSecret: secretFields.some((f) => !!cfg[f]),
    lastTestAt: row.lastTestAt, lastTestOk: row.lastTestOk,
    lastSyncAt: row.lastSyncAt, lastError: row.lastError,
  };
}

export async function listConnectors() {
  const rows = await Promise.all(CONNECTOR_PROVIDERS.map((p) => getOrCreate(p)));
  return rows.map(publicConfig);
}

export async function getConnector(provider: string) {
  if (!CONNECTOR_PROVIDERS.includes(provider as any)) return null;
  return publicConfig(await getOrCreate(provider));
}

/** Save config. Secret fields merge: empty string keeps the stored secret,
 *  so the UI never needs to round-trip it. */
export async function saveConnector(provider: string, patch: {
  enabled?: boolean; mode?: "demo" | "live"; config?: Record<string, any>;
}) {
  if (!CONNECTOR_PROVIDERS.includes(provider as any)) return { ok: false as const, error: "موصل غير معروف" };
  const row = await getOrCreate(provider);
  const current = decryptJson<Record<string, any>>(row.configEncrypted);
  const next = { ...current };
  for (const [k, v] of Object.entries(patch.config ?? {})) {
    if (v === "" || v === undefined || v === null) continue;
    next[k] = v;
  }
  const mode = patch.mode === "live" ? "live" : patch.mode === "demo" ? "demo" : row.mode;
  if (mode === "live" && ["brevo", "hubspot", "zoho"].includes(provider) && !next.apiKey && !next.accessToken) {
    return { ok: false as const, error: "الوضع الحي يحتاج مفتاح API — أو خله على الوضع التجريبي" };
  }
  const updated = await prisma.connectorConfig.update({
    where: { provider },
    data: {
      enabled: patch.enabled ?? row.enabled, mode,
      configEncrypted: encryptJson(next),
    },
  });
  await logOperation({ tool: "connector.save", source: "ui", summary: `حُفظ إعداد موصل ${provider} (${mode})` }).catch(() => {});
  return { ok: true as const, connector: publicConfig(updated) };
}

const TEST_CALL: Record<string, (cfg: any) => { url: string; headers: Record<string, string> }> = {
  brevo: (cfg) => ({ url: "https://api.brevo.com/v3/account", headers: { "api-key": cfg.apiKey ?? "", accept: "application/json" } }),
  hubspot: (cfg) => ({ url: "https://api.hubapi.com/crm/v3/objects/contacts?limit=1", headers: { Authorization: `Bearer ${cfg.accessToken ?? cfg.apiKey ?? ""}` } }),
  zoho: (cfg) => ({ url: "https://www.zohoapis.com/crm/v2/users?type=CurrentUser", headers: { Authorization: `Zoho-oauthtoken ${cfg.accessToken ?? cfg.apiKey ?? ""}` } }),
};

export async function testConnector(provider: string, fetchFn: ConnectorFetch = defaultFetch) {
  if (!CONNECTOR_PROVIDERS.includes(provider as any)) return { ok: false as const, error: "موصل غير معروف" };
  const row = await getOrCreate(provider);
  let result: { ok: boolean; detail: string };
  if (row.mode === "demo") {
    result = { ok: true, detail: "وضع تجريبي — الاتصال محاكاة، ما انرسل شي لأي مزود" };
  } else if (provider === "phone") {
    const { testPhoneProvider } = await import("./phone");
    const r = await testPhoneProvider();
    result = { ok: r.ok, detail: r.detail };
  } else if (provider === "calendar") {
    const { getCalendarSync } = await import("./booking");
    const r = await (await getCalendarSync()).testConnection();
    result = { ok: r.ok, detail: r.detail };
  } else {
    const cfg = decryptJson<Record<string, any>>(row.configEncrypted);
    const call = TEST_CALL[provider](cfg);
    try {
      const res = await fetchFn(call.url, { method: "GET", headers: call.headers });
      result = res.ok
        ? { ok: true, detail: `اتصال ${CONNECTOR_LABEL[provider]} ناجح` }
        : { ok: false, detail: `رفض المزود الاتصال (HTTP ${res.status}) — راجِع المفتاح والصلاحيات` };
    } catch (e: any) {
      result = { ok: false, detail: `تعذّر الوصول للمزود: ${String(e?.message ?? "error").slice(0, 120)}` };
    }
  }
  await prisma.connectorConfig.update({
    where: { provider },
    data: { lastTestAt: new Date(), lastTestOk: result.ok, lastError: result.ok ? null : result.detail },
  }).catch(() => {});
  return { ok: result.ok, mode: row.mode, detail: result.detail };
}

type InterestedCompany = { companyName: string; email: string; score: number; level: string };

async function interestedCompanies(limit = 50): Promise<InterestedCompany[]> {
  const hot = await getHotCompanies(limit);
  const out: InterestedCompany[] = [];
  for (const h of hot) {
    const company = await prisma.company.findUnique({
      where: { id: h.companyId }, select: { email: true, salesEmail: true, adminEmail: true },
    }).catch(() => null);
    const email = company?.email || company?.salesEmail || company?.adminEmail || "";
    if (email) out.push({ companyName: h.companyName, email, score: h.interest.score, level: h.interest.level });
  }
  return out;
}

const SYNC_CALL: Record<string, (cfg: any, c: InterestedCompany) => { url: string; headers: Record<string, string>; body: any }> = {
  brevo: (cfg, c) => ({
    url: "https://api.brevo.com/v3/contacts",
    headers: { "api-key": cfg.apiKey ?? "", "Content-Type": "application/json" },
    body: { email: c.email, attributes: { COMPANY: c.companyName, ISALES_SCORE: c.score }, updateEnabled: true },
  }),
  hubspot: (cfg, c) => ({
    url: "https://api.hubapi.com/crm/v3/objects/contacts",
    headers: { Authorization: `Bearer ${cfg.accessToken ?? cfg.apiKey ?? ""}`, "Content-Type": "application/json" },
    body: { properties: { email: c.email, company: c.companyName } },
  }),
  zoho: (cfg, c) => ({
    url: "https://www.zohoapis.com/crm/v2/Leads",
    headers: { Authorization: `Zoho-oauthtoken ${cfg.accessToken ?? cfg.apiKey ?? ""}`, "Content-Type": "application/json" },
    body: { data: [{ Last_Name: c.companyName, Company: c.companyName, Email: c.email }] },
  }),
};

/** Sync interested (hot/warm) companies only. Demo mode counts what WOULD
 *  sync and sends nothing. */
export async function syncInterested(provider: string, fetchFn: ConnectorFetch = defaultFetch, limit = 50) {
  if (!["brevo", "hubspot", "zoho"].includes(provider)) return { ok: false as const, error: "المزامنة لموصلات CRM فقط (Brevo/HubSpot/Zoho)" };
  const row = await getOrCreate(provider);
  if (!row.enabled) return { ok: false as const, error: "الموصل موقوف — فعّله من الإعدادات أولاً" };
  const companies = await interestedCompanies(Math.min(limit, 50));
  if (row.mode === "demo") {
    await prisma.connectorConfig.update({ where: { provider }, data: { lastSyncAt: new Date(), lastError: null } }).catch(() => {});
    return { ok: true as const, mode: "demo" as const, candidates: companies.length, synced: 0, failed: 0,
      detail: `وضع تجريبي: ${companies.length} عميل محتمل مهتم كانت ستُزامن — ما انرسل شي فعلياً` };
  }
  const cfg = decryptJson<Record<string, any>>(row.configEncrypted);
  let synced = 0, failed = 0;
  for (const c of companies) {
    const call = SYNC_CALL[provider](cfg, c);
    try {
      const res = await fetchFn(call.url, { method: "POST", headers: call.headers, body: JSON.stringify(call.body) });
      if (res.ok || res.status === 409) synced++; else failed++;
    } catch { failed++; }
  }
  await prisma.connectorConfig.update({
    where: { provider },
    data: { lastSyncAt: new Date(), lastError: failed ? `فشلت مزامنة ${failed} عميل محتمل` : null },
  }).catch(() => {});
  await logOperation({ tool: "connector.sync", source: "ui", summary: `مزامنة مهتمين إلى ${provider}: ${synced} ناجحة، ${failed} فاشلة من ${companies.length}` }).catch(() => {});
  return { ok: failed === 0, mode: "live" as const, candidates: companies.length, synced, failed,
    detail: `زُومن ${synced} عميل محتمل مهتم إلى ${CONNECTOR_LABEL[provider]}${failed ? ` وفشلت ${failed}` : ""}` };
}
