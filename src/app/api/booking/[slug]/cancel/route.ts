import { NextResponse } from "next/server";
import { cancelBooking } from "@/lib/services/booking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public cancel with the one-time token returned at booking. */
export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  const res = await cancelBooking(body?.bookingId ?? "", body?.cancelToken);
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
