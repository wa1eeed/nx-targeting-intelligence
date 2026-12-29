import { NextResponse } from "next/server";
import { getAvailableSlots, createBooking } from "@/lib/services/booking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public booking link API. GET = settings + available slots (timezone-aware,
 *  conflicts removed). POST = book a slot. Sends no email. */
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const res = await getAvailableSlots(params.slug);
  return NextResponse.json({ ok: true, ...res });
}

export async function POST(req: Request, { params }: { params: { slug: string } }) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const res = await createBooking(params.slug, {
    name: body?.name, email: body?.email, phone: body?.phone,
    companyName: body?.companyName, startsAt: body?.startsAt, notes: body?.notes,
    companyId: body?.companyId, opportunityId: body?.opportunityId,
  });
  return NextResponse.json(res, { status: res.ok ? 201 : 400 });
}
