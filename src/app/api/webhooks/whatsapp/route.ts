import { NextResponse } from "next/server";
import {
  verifyWhatsAppWebhook, verifyWhatsAppSignature, applyWhatsAppWebhook,
} from "@/lib/services/whatsapp-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Meta WhatsApp webhook. GET = verification handshake (hub.challenge).
 *  POST = delivery states + inbound messages, HMAC-signed with the app
 *  secret (X-Hub-Signature-256); unsigned payloads are refused. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const res = await verifyWhatsAppWebhook(
    url.searchParams.get("hub.mode"),
    url.searchParams.get("hub.verify_token"),
    url.searchParams.get("hub.challenge"),
  );
  if (!res.ok) return new Response("forbidden", { status: 403 });
  return new Response(res.challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
}

export async function POST(req: Request) {
  const raw = await req.text();
  const valid = await verifyWhatsAppSignature(raw, req.headers.get("x-hub-signature-256"));
  if (!valid) return NextResponse.json({ ok: false, error: "bad_signature" }, { status: 401 });
  let payload: any;
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const res = await applyWhatsAppWebhook(payload);
  return NextResponse.json(res);
}
