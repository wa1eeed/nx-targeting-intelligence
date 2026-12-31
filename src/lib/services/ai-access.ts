import { getSettings, updateSettings } from "./settings";
import { encryptSecret, decryptSecret } from "@/lib/secret-box";
import {
  AI_PROVIDERS, parseAiProviders, parseApiKeys, generateApiKey,
  type AiProviderKey, type ApiKeyPermission, type StoredApiKey,
} from "@/lib/ai-providers";

/**
 * AI access storage (SaaS phase 1): provider configs and public API keys
 * live inside mcpSettings JSON (no migration), provider keys AES-256-GCM
 * encrypted via secret-box, API keys stored as SHA-256 hashes only.
 * Everything disabled/empty by default; the platform works without any of it.
 */
async function mcpSettings(): Promise<Record<string, any>> {
  const s: any = await getSettings();
  return (s.mcpSettings && typeof s.mcpSettings === "object") ? s.mcpSettings : {};
}
async function saveMcpSettings(patch: Record<string, unknown>) {
  const current = await mcpSettings();
  await updateSettings({ mcpSettings: { ...current, ...patch } });
}

export async function getAiProviderStates() {
  return parseAiProviders((await mcpSettings()).aiProviders);
}

export async function saveAiProvider(input: {
  provider: AiProviderKey; enabled: boolean; model: string; apiKey?: string;
}) {
  const current = await mcpSettings();
  const providers = { ...(current.aiProviders ?? {}) };
  const prev = providers[input.provider] ?? {};
  providers[input.provider] = {
    enabled: input.enabled,
    model: input.model,
    // Empty key field keeps the stored encrypted key; never echo it back.
    keyEncrypted: input.apiKey?.trim() ? encryptSecret(input.apiKey.trim()) : (prev.keyEncrypted ?? ""),
  };
  await saveMcpSettings({ aiProviders: providers });
  return parseAiProviders(providers)[input.provider];
}

/** Owner-clicked connection test. No key / disabled = honest message, no call. */
export async function testAiProvider(provider: AiProviderKey): Promise<{ ok: boolean; message: string }> {
  const cfg = ((await mcpSettings()).aiProviders ?? {})[provider] ?? {};
  const key = decryptSecret(String(cfg.keyEncrypted ?? ""));
  const label = AI_PROVIDERS.find((p) => p.key === provider)?.label ?? provider;
  if (!key) return { ok: false, message: `ما فيه مفتاح محفوظ لـ ${label} للحين. الصق مفتاحك واحفظ أول.` };
  try {
    const res = provider === "anthropic"
      ? await fetch("https://api.anthropic.com/v1/models", {
          headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
          signal: AbortSignal.timeout(10000),
        })
      : await fetch("https://api.openai.com/v1/models", {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(10000),
        });
    return res.ok
      ? { ok: true, message: `الاتصال بـ ${label} سليم والمفتاح شغال.` }
      : { ok: false, message: `${label} رفض المفتاح (HTTP ${res.status}). تأكد من المفتاح وصلاحياته.` };
  } catch {
    return { ok: false, message: `ما قدرنا نوصل لـ ${label}. جرّب مرة ثانية بعد شوي.` };
  }
}

export async function listApiKeys() {
  const { publicApiKeys } = await import("@/lib/ai-providers");
  return publicApiKeys((await mcpSettings()).apiKeys);
}

/** Creates a key; the plain key is returned ONCE for the owner to copy. */
export async function createApiKey(name: string, permissions: ApiKeyPermission[]) {
  const current = await mcpSettings();
  const keys = parseApiKeys(current.apiKeys);
  const gen = generateApiKey();
  const record: StoredApiKey = {
    id: `key-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim().slice(0, 80) || "مفتاح API",
    prefix: gen.prefix, hash: gen.hash,
    permissions: permissions.length ? permissions : ["read"],
    createdAt: new Date().toISOString(), revokedAt: null,
  };
  await saveMcpSettings({ apiKeys: [...keys, record] });
  return { plain: gen.plain, record: { ...record, hash: undefined } };
}

export async function revokeApiKey(id: string) {
  const current = await mcpSettings();
  const keys = parseApiKeys(current.apiKeys).map((k) =>
    k.id === id ? { ...k, revokedAt: new Date().toISOString() } : k);
  await saveMcpSettings({ apiKeys: keys });
}

/** In-platform AI message generation for the campaign wizard (owner
 *  2026-12-31). Uses the first enabled provider with a saved key; disabled
 *  state is honest and never fakes a draft. The draft is returned for the
 *  user to edit and must pass the proofreading gate in the wizard. */
export async function generateWizardMessage(input: {
  product: string; targetDescription: string; objective: string; companyName: string;
  tone?: "friendly" | "professional" | "direct";
  lead?: import("@/lib/message-generation").LeadEvidence;
}): Promise<{ ok: boolean; message: string; subject?: string; body?: string; provider?: string }> {
  const providers = ((await mcpSettings()).aiProviders ?? {}) as Record<string, any>;
  const states = parseAiProviders(providers);
  const key = (Object.keys(states) as AiProviderKey[]).find((k) => states[k].enabled);
  if (!key) {
    return { ok: false, message: "ما فيه مزود ذكاء مربوط للحين. اربط Anthropic أو OpenAI من الإعدادات ← مزودو الذكاء الاصطناعي، أو اكتب الرسالة بنفسك أو اختر قالب." };
  }
  const apiKey = decryptSecret(String(providers[key]?.keyEncrypted ?? ""));
  const model = states[key].model;
  const { buildGenerationPrompt, sampleLeadPreview } = await import("@/lib/message-generation");
  const { system, prompt } = buildGenerationPrompt({
    offer: input.product, audience: input.targetDescription, goal: input.objective,
    tone: input.tone ?? "friendly", companyName: input.companyName,
    lead: input.lead ?? sampleLeadPreview({ product: input.product, audience: input.targetDescription }).lead,
  });
  try {
    const res = key === "anthropic"
      ? await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
          body: JSON.stringify({ model, max_tokens: 700, system, messages: [{ role: "user", content: prompt }] }),
          signal: AbortSignal.timeout(30000),
        })
      : await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
          body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: prompt }] }),
          signal: AbortSignal.timeout(30000),
        });
    if (!res.ok) return { ok: false, message: `مزود الذكاء رفض الطلب (HTTP ${res.status}). تأكد من المفتاح والرصيد، أو اكتب الرسالة بنفسك.` };
    const data: any = await res.json();
    const text = key === "anthropic"
      ? (data.content ?? []).map((c: any) => c.text ?? "").join("")
      : (data.choices?.[0]?.message?.content ?? "");
    const parsed = JSON.parse(String(text).replace(/^```(?:json)?|```$/gm, "").trim());
    const subject = String(parsed.subject ?? "").trim();
    const body = String(parsed.body ?? "").trim();
    if (!subject || !body) return { ok: false, message: "رجع الذكاء بمسودة ناقصة. جرّب مرة ثانية أو اكتبها بنفسك." };
    const { evaluateProofreading } = await import("@/lib/proofreading");
    const proof = evaluateProofreading({ subject, body });
    const label = AI_PROVIDERS.find((p) => p.key === key)?.label ?? key;
    return {
      ok: true, subject, body, provider: key,
      message: proof.ok
        ? `كتبها لك ${label} ومرت ببوابة التدقيق اللغوي. راجعها وعدّلها قبل الإطلاق.`
        : `كتبها لك ${label}، بس بوابة التدقيق وقفتها: ${proof.reasons.map((r) => r.replace(/^proofreading_\w+:\s*/, "")).join(" ")} عدّلها عشان تقدر تكمل.`,
    };
  } catch {
    return { ok: false, message: "ما قدرنا نوصل لمزود الذكاء الحين. جرّب مرة ثانية، أو اكتب الرسالة بنفسك أو اختر قالب." };
  }
}
