import { NextResponse } from "next/server";
import { verifyWebhookSignature, applyIncomingEvent } from "@/lib/services/integrations";

export const dynamic = "force-dynamic";

/** Signed incoming webhook (Saudi triggers, call outcomes, WhatsApp replies,
 *  CRM updates). Secret comes from ISALES_WEBHOOK_SECRET; without it the
 *  endpoint refuses everything — never open by default. */
export async function POST(req: Request) {
  const secret = process.env.ISALES_WEBHOOK_SECRET || "";
  const body = await req.text();
  if (!secret || !verifyWebhookSignature(secret, body, req.headers.get("x-isales-signature"))) {
    return NextResponse.json({ ok: false, error: "bad_signature" }, { status: 401 });
  }
  let ev: any;
  try { ev = JSON.parse(body); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  if (!["saudi_trigger", "call_completed", "whatsapp_reply", "crm_update"].includes(ev?.type)) {
    return NextResponse.json({ ok: false, error: "unknown_type" }, { status: 400 });
  }
  const res = await applyIncomingEvent(ev);
  return NextResponse.json(res);
}
