import { NextResponse } from "next/server";
import { recordPageVisit } from "@/lib/services/subscribers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public page-visit tracking with UTM + optional company/contact link. */
export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const visit = await recordPageVisit({
    slug: body?.slug, path: body?.path, visitorKey: body?.visitorKey,
    referrer: body?.referrer ?? req.headers.get("referer") ?? undefined,
    utm: body?.utm, email: body?.email,
    companyId: body?.companyId, contactId: body?.contactId, subscriberId: body?.subscriberId,
  });
  return NextResponse.json({ ok: true, visitId: visit.id }, { status: 201 });
}
