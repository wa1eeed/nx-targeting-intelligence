import { NextResponse } from "next/server";
import { verifyUnsubscribe } from "@/lib/unsubscribe";
import { addSuppression } from "@/lib/services/emails";
import { logOperation } from "@/lib/services/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function unsubscribe(email: string, token: string): Promise<boolean> {
  const e = (email || "").trim().toLowerCase();
  if (!verifyUnsubscribe(e, token)) return false;
  await addSuppression(e, "unsubscribe").catch(() => {});
  await logOperation({ tool: "email.unsubscribe", source: "system", summary: `إلغاء اشتراك عبر رابط: ${e}` }).catch(() => {});
  return true;
}

/** One-click unsubscribe (List-Unsubscribe-Post from the recipient's mail client). */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const ok = await unsubscribe(url.searchParams.get("e") || "", url.searchParams.get("t") || "");
  return NextResponse.json({ ok });
}

/** A direct GET (e.g. someone opens the header URL) lands on the confirmation page. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  return NextResponse.redirect(`${url.origin}/unsubscribe?${url.searchParams.toString()}`);
}
