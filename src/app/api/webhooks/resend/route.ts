import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { env } from "@/lib/env";
import { applyDeliveryEvent, recordInbound } from "@/lib/services/emails";
import { logOperation } from "@/lib/services/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Verify a Svix-signed webhook (Resend uses Svix). Returns true if valid, or if
// no secret is configured (verification disabled for local/testing).
function verifySvix(rawBody: string, headers: Headers): boolean {
  const secret = env.resendWebhookSecret;
  if (!secret) return true; // verification disabled

  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signature = headers.get("svix-signature");
  if (!id || !timestamp || !signature) return false;

  const secretBytes = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const signedContent = `${id}.${timestamp}.${rawBody}`;
  const expected = crypto
    .createHmac("sha256", secretBytes)
    .update(signedContent)
    .digest("base64");

  // signature header: space-separated list of "v1,<sig>"
  const provided = signature.split(" ").map((s) => s.split(",")[1]);
  return provided.some((sig) => {
    if (!sig || sig.length !== expected.length) return false;
    try {
      return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    } catch {
      return false;
    }
  });
}

export async function POST(req: NextRequest) {
  const raw = await req.text();

  if (!verifySvix(raw, req.headers)) {
    await logOperation({ tool: "webhook.resend", source: "system", status: "error", summary: "توقيع Webhook غير صالح" });
    return new NextResponse("invalid signature", { status: 401 });
  }

  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    return new NextResponse("bad json", { status: 400 });
  }

  const type: string = event?.type ?? "";

  try {
    if (type === "email.received" || type === "inbound.email") {
      // Inbound reply. Resend's webhook is metadata-only — recordInbound fetches the
      // full body + attachments from the Receiving API using this id.
      const d = event.data ?? {};
      await recordInbound({
        receivingId: d.email_id ?? d.id ?? "",
        fromEmail: d.from?.address ?? d.from ?? "",
        toEmail: Array.isArray(d.to) ? d.to[0]?.address ?? d.to[0] ?? "" : d.to ?? "",
        subject: d.subject ?? "",
        body: d.html ?? d.text ?? "",
        raw: d,
      });
    } else if (type.startsWith("email.")) {
      await applyDeliveryEvent({
        type,
        providerMessageId: event.data?.email_id ?? event.data?.id,
        data: event.data,
      });
    }
    await logOperation({ tool: "webhook.resend", source: "system", status: "ok", summary: `حدث: ${type}` });
  } catch (e: any) {
    await logOperation({ tool: "webhook.resend", source: "system", status: "error", summary: e?.message ?? "webhook error" });
    return new NextResponse("error", { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
