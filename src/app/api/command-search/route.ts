import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { unifiedSearch, EMPTY_SEARCH } from "@/lib/services/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Wave 4 unified search — same service and groups as the /search page
 *  (companies, opportunities, campaigns, messages, landing pages, social
 *  posts, tasks, settings sections). A failure returns ok:false so the
 *  palette can say «تعذّر البحث» instead of pretending «لا نتائج». */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ ok: true, ...EMPTY_SEARCH });
  try {
    const groups = await unifiedSearch(q, 6);
    return NextResponse.json({ ok: true, ...groups });
  } catch {
    return NextResponse.json({ ok: false, error: "search_failed" }, { status: 500 });
  }
}
