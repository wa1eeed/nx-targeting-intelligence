import { createHmac, timingSafeEqual } from "crypto";
import { env } from "./env";

// Per-message Reply-To: each outbound email gets a unique, signed reply address
// like r-<emailId>-<sig>@reply.nx.sa. When the customer replies, the inbound
// webhook decodes it back to the exact message (hence its opportunity) — far more
// reliable than matching by the sender address alone.

function sig(emailId: string): string {
  return createHmac("sha256", env.authSecret || "insecure-dev-secret-change-me")
    .update(`reply:${emailId}`)
    .digest("hex")
    .slice(0, 12);
}

export function replyLocalPart(emailId: string): string {
  return `r-${emailId}-${sig(emailId)}`;
}

export function replyToAddress(emailId: string, domain: string): string {
  return `${replyLocalPart(emailId)}@${domain}`;
}

/** Decode a reply address (or raw local part) back to the message id, if the
 *  signature is valid. Returns null when it isn't one of our reply addresses. */
export function parseReplyAddress(address: string): string | null {
  const local = (address || "").trim().toLowerCase().split("@")[0] || "";
  const m = local.match(/^r-(.+)-([a-f0-9]{12})$/);
  if (!m) return null;
  const [, emailId, provided] = m;
  try {
    const expected = sig(emailId);
    if (provided.length === expected.length && timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
      return emailId;
    }
  } catch {
    /* ignore */
  }
  return null;
}
