// Provider-agnostic AI access (owner 2026-12-31): the platform works from
// inside, and from outside via MCP from ANY AI client (Claude, ChatGPT,
// others) with the same tools/permissions. Provider APIs (Anthropic,
// OpenAI, gradually more) are an optional in-platform layer, disabled by
// default, keys encrypted at rest, adapter interface provider-swappable.

import { createHash, randomBytes, timingSafeEqual } from "crypto";

export const AI_PROVIDERS = [
  {
    key: "anthropic", label: "Anthropic (Claude)",
    models: ["claude-sonnet-4-5", "claude-haiku-4-5", "claude-opus-4-5"],
    keyHint: "مفتاح يبدأ بـ sk-ant- من حسابك في Anthropic",
  },
  {
    key: "openai", label: "OpenAI (ChatGPT)",
    models: ["gpt-5", "gpt-5-mini", "gpt-4.1"],
    keyHint: "مفتاح يبدأ بـ sk- من حسابك في OpenAI",
  },
] as const;
export type AiProviderKey = (typeof AI_PROVIDERS)[number]["key"];

export type AiProviderState = { enabled: boolean; model: string; hasKey: boolean };

/** Masked, UI-safe view of stored provider config. Never returns keys. */
export function parseAiProviders(raw: unknown): Record<AiProviderKey, AiProviderState> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const out = {} as Record<AiProviderKey, AiProviderState>;
  for (const p of AI_PROVIDERS) {
    const cfg = (r[p.key] ?? {}) as Record<string, any>;
    out[p.key] = {
      enabled: cfg.enabled === true && !!cfg.keyEncrypted,
      model: (p.models as readonly string[]).includes(cfg.model) ? cfg.model : p.models[0],
      hasKey: !!cfg.keyEncrypted,
    };
  }
  return out;
}

/** Adapter contract every provider implements; swapping providers never
 *  changes callers. Implementations land gradually behind this interface. */
export interface AiProviderAdapter {
  key: AiProviderKey;
  testConnection(apiKey: string): Promise<{ ok: boolean; message: string }>;
  complete(input: { apiKey: string; model: string; system: string; prompt: string }): Promise<string>;
}

// ── MCP permission groups, plain Arabic ─────────────────────────────────────
export const MCP_PERMISSION_GROUPS = [
  { key: "read", label: "قراءة", desc: "يشوف الحملات والعملاء المحتملين والرسائل والأرقام. مسموحة دايماً." },
  { key: "write", label: "كتابة", desc: "ينشئ مسودات ومهام وفرص ويعدل المحتوى. التغييرات الحساسة تحتاج تفعيلك تحت." },
  { key: "send", label: "إرسال", desc: "يعتمد ويرسل داخل حدودك ووقت الإرسال وطريقة الاعتماد اللي اخترتها في الحملة." },
] as const;

// ── Public API keys ─────────────────────────────────────────────────────────
export const API_KEY_PERMISSIONS = [
  { key: "read", label: "قراءة", desc: "قراءة الحملات والعملاء المحتملين والنتائج" },
  { key: "write", label: "كتابة", desc: "إنشاء وتعديل الحملات والمهام والفرص" },
  { key: "send", label: "إرسال", desc: "اعتماد الرسائل وإرسالها داخل حدودك" },
] as const;
export type ApiKeyPermission = (typeof API_KEY_PERMISSIONS)[number]["key"];

/** Plain rate limit shown in UI/docs; enforced at the API layer in phase 2. */
export const API_RATE_LIMIT = { perMinute: 60, label: "60 طلب بالدقيقة لكل مفتاح" };

export type StoredApiKey = {
  id: string; name: string; prefix: string; hash: string;
  permissions: ApiKeyPermission[]; createdAt: string; revokedAt?: string | null;
};

export function hashApiKey(plain: string): string {
  return createHash("sha256").update(`isales-api-key:${plain}`).digest("hex");
}
export function generateApiKey(): { plain: string; prefix: string; hash: string } {
  const plain = `isk_${randomBytes(24).toString("base64url")}`;
  return { plain, prefix: plain.slice(0, 12), hash: hashApiKey(plain) };
}
export function verifyApiKey(plain: string, stored: StoredApiKey): boolean {
  if (stored.revokedAt) return false;
  const a = Buffer.from(hashApiKey(plain));
  const b = Buffer.from(stored.hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function parseApiKeys(raw: unknown): StoredApiKey[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((k: any) => k && k.id && k.hash).map((k: any) => ({
    id: String(k.id), name: String(k.name ?? "مفتاح"), prefix: String(k.prefix ?? ""),
    hash: String(k.hash),
    permissions: (Array.isArray(k.permissions) ? k.permissions : ["read"])
      .filter((p: string) => API_KEY_PERMISSIONS.some((x) => x.key === p)),
    createdAt: String(k.createdAt ?? ""), revokedAt: k.revokedAt ?? null,
  }));
}
/** UI-safe view: prefix only, never the hash or the key itself. */
export function publicApiKeys(raw: unknown) {
  return parseApiKeys(raw).map(({ hash: _hash, ...rest }) => rest);
}
