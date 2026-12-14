import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { listReceivedAttachments } from "@/lib/resend-inbound";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Download an inbound reply's attachment. Resend's signed download URLs expire
 *  (~1h), so we fetch a fresh one on each click and redirect to it. Admin-only. */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return new Response("unauthorized", { status: 401 });

  const rid = req.nextUrl.searchParams.get("rid") || "";
  const aid = req.nextUrl.searchParams.get("aid") || "";
  if (!rid || !aid) return new Response("bad request", { status: 400 });

  const list = await listReceivedAttachments(rid);
  const a = list.find((x) => x.id === aid);
  if (!a?.download_url) return new Response("not found", { status: 404 });

  return NextResponse.redirect(a.download_url);
}
