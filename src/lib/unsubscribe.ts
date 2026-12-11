import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/lib/env";

/**
 * One-click unsubscribe tokens. Each recipient email gets a deterministic HMAC
 * token so an unsubscribe link can't be forged or used to suppress arbitrary
 * addresses, while needing no stored per-email state.
 */
function secret() {
  return env.authSecret || "insecure-dev-secret-change-me";
}

export function unsubscribeToken(email: string): string {
  const e = email.trim().toLowerCase();
  return createHmac("sha256", secret()).update(`unsub:${e}`).digest("hex").slice(0, 32);
}

export function verifyUnsubscribe(email: string, token: string): boolean {
  if (!email || !token) return false;
  const expected = unsubscribeToken(email);
  if (token.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
  } catch {
    return false;
  }
}

/** The visible footer link (lands on a confirmation page). */
export function unsubscribeUrl(email: string): string {
  const e = email.trim().toLowerCase();
  const base = env.appUrl.replace(/\/$/, "");
  return `${base}/unsubscribe?e=${encodeURIComponent(e)}&t=${unsubscribeToken(e)}`;
}

/** The List-Unsubscribe header target (one-click POST, per Gmail/Yahoo rules). */
export function unsubscribePostUrl(email: string): string {
  const e = email.trim().toLowerCase();
  const base = env.appUrl.replace(/\/$/, "");
  return `${base}/api/unsubscribe?e=${encodeURIComponent(e)}&t=${unsubscribeToken(e)}`;
}
