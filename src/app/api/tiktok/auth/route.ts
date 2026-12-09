import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { getSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { buildAuthUrl } from "@/lib/services/tiktok";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Start the TikTok OAuth (Login Kit) flow. */
export async function GET(req: Request) {
  const session = await getSession();
  const base = new URL(req.url).origin;
  if (!session) return NextResponse.redirect(`${base}/login`);
  if (!env.tiktokClientKey || !env.tiktokClientSecret) {
    return NextResponse.redirect(`${base}/social?tiktok=unconfigured`);
  }
  const state = randomBytes(16).toString("hex");
  cookies().set("tiktok_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return NextResponse.redirect(buildAuthUrl(state));
}
