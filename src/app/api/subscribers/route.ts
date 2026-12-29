import { NextResponse } from "next/server";
import { subscribe, unsubscribeSubscriber } from "@/lib/services/subscribers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public subscribe (explicit consent + double opt-in). The confirm token is
 *  returned to the caller to deliver via an existing approved path; this
 *  endpoint never emails it. DELETE = unsubscribe by email. */
export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const res = await subscribe({
    email: body?.email, name: body?.name, phone: body?.phone,
    consent: body?.consent === true, consentSource: body?.consentSource ?? "api",
    utm: body?.utm,
  });
  return NextResponse.json(res, { status: res.ok ? 201 : 400 });
}

export async function DELETE(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { body = {}; }
  const res = await unsubscribeSubscriber(body?.email ?? "");
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
