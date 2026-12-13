// Simple EmailProvider abstraction so the provider can be swapped later.
import { Resend } from "resend";
import { env } from "@/lib/env";

export type EmailAttachment = { filename: string; path?: string; content?: string };
export type SendInput = {
  to: string;
  from: string;
  subject: string;
  html: string;
  text?: string;
  idempotencyKey?: string;
  attachments?: EmailAttachment[];
  replyTo?: string;
  headers?: Record<string, string>;
};

export type SendResult =
  | { ok: true; providerMessageId: string }
  | { ok: false; error: string };

export interface EmailProvider {
  readonly name: string;
  readonly configured: boolean;
  send(input: SendInput): Promise<SendResult>;
}

class ResendProvider implements EmailProvider {
  readonly name = "resend";
  private client: Resend | null;
  constructor() {
    this.client = env.resendApiKey ? new Resend(env.resendApiKey) : null;
  }
  get configured() {
    return !!this.client;
  }
  async send(input: SendInput): Promise<SendResult> {
    if (!this.client) return { ok: false, error: "RESEND_API_KEY not configured" };
    try {
      const { data, error } = await this.client.emails.send(
        {
          to: input.to,
          from: input.from,
          subject: input.subject,
          html: input.html,
          ...(input.text ? { text: input.text } : {}),
          ...(input.attachments?.length ? { attachments: input.attachments } : {}),
          ...(input.replyTo ? { replyTo: input.replyTo } : {}),
          ...(input.headers ? { headers: input.headers } : {}),
        },
        input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
      );
      if (error) return { ok: false, error: error.message || "resend error" };
      return { ok: true, providerMessageId: data?.id ?? "" };
    } catch (e: any) {
      return { ok: false, error: e?.message ?? "unknown send error" };
    }
  }
}

let provider: EmailProvider | null = null;
export function getEmailProvider(): EmailProvider {
  if (!provider) provider = new ResendProvider();
  return provider;
}
