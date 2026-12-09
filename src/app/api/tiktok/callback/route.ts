import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { exchangeCode } from "@/lib/services/tiktok";
import { logOperation } from "@/lib/services/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** TikTok OAuth redirect target: verify state, exchange the code, store tokens. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const base = url.origin;
  const session = await getSession();
  if (!session) return NextResponse.redirect(`${base}/login`);

  const err = url.searchParams.get("error");
  if (err) return NextResponse.redirect(`${base}/social?tiktok=denied`);

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const saved = cookies().get("tiktok_oauth_state")?.value;
  cookies().set("tiktok_oauth_state", "", { path: "/", maxAge: 0 });

  if (!code || !state || !saved || state !== saved) {
    return NextResponse.redirect(`${base}/social?tiktok=state_error`);
  }

  const res = await exchangeCode(code);
  await logOperation({
    tool: "tiktok.connect",
    source: "ui",
    status: res.ok ? "ok" : "error",
    summary: res.ok ? "ربط حساب تيك توك" : `فشل ربط تيك توك: ${res.error}`,
  });
  return NextResponse.redirect(`${base}/social?tiktok=${res.ok ? "connected" : "error"}`);
}
