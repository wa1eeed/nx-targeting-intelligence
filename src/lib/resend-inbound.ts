// Resend Receiving API — fetch an inbound email's full content.
//
// Resend's `email.received` webhook is METADATA ONLY (from/to/subject/email_id +
// attachment descriptors). The body (HTML/text) and attachment bytes must be
// fetched separately with the email id. We ask for `html_format=data_uri` so inline
// images come back embedded as base64 data URIs — they render in our inbox without
// any external fetch (good for both fidelity and privacy).
import { env } from "./env";

const API = "https://api.resend.com";

export type ReceivedAttachmentMeta = {
  id: string;
  filename: string;
  content_type?: string;
  content_disposition?: string | null;
  content_id?: string | null;
  size?: number;
};

export type ReceivedEmail = {
  id: string;
  from?: string;
  to?: string[];
  subject?: string;
  html?: string | null;
  html_format?: "data_uri" | "cid";
  text?: string | null;
  attachments?: ReceivedAttachmentMeta[];
};

/** Fetch an inbound email's full content (HTML with inline data-URI images, plain
 *  text, and attachment metadata). Returns null on any failure — callers fall back
 *  to whatever the webhook carried. */
export async function fetchReceivedEmail(id: string): Promise<ReceivedEmail | null> {
  if (!env.resendApiKey || !id) return null;
  try {
    const r = await fetch(`${API}/emails/receiving/${encodeURIComponent(id)}?html_format=data_uri`, {
      headers: { Authorization: `Bearer ${env.resendApiKey}` },
      cache: "no-store",
    });
    if (!r.ok) return null;
    return (await r.json()) as ReceivedEmail;
  } catch {
    return null;
  }
}

export type ReceivedAttachment = ReceivedAttachmentMeta & {
  download_url?: string;
  expires_at?: string;
};

/** List an inbound email's attachments, each with a fresh (signed, ~1h) download
 *  URL. The URLs expire, so this is called on demand when the founder clicks. */
export async function listReceivedAttachments(id: string): Promise<ReceivedAttachment[]> {
  if (!env.resendApiKey || !id) return [];
  try {
    const r = await fetch(`${API}/emails/receiving/${encodeURIComponent(id)}/attachments?limit=100`, {
      headers: { Authorization: `Bearer ${env.resendApiKey}` },
      cache: "no-store",
    });
    if (!r.ok) return [];
    const j = await r.json();
    return Array.isArray(j?.data) ? (j.data as ReceivedAttachment[]) : [];
  } catch {
    return [];
  }
}
