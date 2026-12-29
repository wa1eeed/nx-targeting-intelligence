// AES-256-GCM secret storage for connector/webhook credentials.
// Key is derived from AUTH_SECRET (the app's existing root secret) — the same
// trust boundary as session signing. Plaintext never leaves the service layer;
// API/UI surfaces only ever see masked state.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { env } from "./env";

function key(): Buffer {
  const root = env.authSecret || "insecure-dev-secret-change-me";
  return createHash("sha256").update(`isales-secret-box:${root}`).digest();
}

/** Encrypt a UTF-8 secret. Format: v1.<iv b64>.<tag b64>.<cipher b64> */
export function encryptSecret(plain: string): string {
  if (!plain) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64")}.${cipher.getAuthTag().toString("base64")}.${data.toString("base64")}`;
}

export function decryptSecret(stored: string): string {
  if (!stored) return "";
  const [v, iv, tag, data] = stored.split(".");
  if (v !== "v1" || !iv || !tag || !data) return "";
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export function encryptJson(value: unknown): string {
  return encryptSecret(JSON.stringify(value ?? {}));
}
export function decryptJson<T = Record<string, any>>(stored: string): T {
  try { return JSON.parse(decryptSecret(stored) || "{}") as T; } catch { return {} as T; }
}

/** Masked display state — never the secret itself. */
export function maskedSecretState(stored: string): { configured: boolean; masked: string } {
  const plain = decryptSecret(stored);
  if (!plain) return { configured: false, masked: "غير مُعد" };
  return { configured: true, masked: `••••••••${plain.slice(-4)}` };
}
