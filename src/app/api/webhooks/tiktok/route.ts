import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/lib/env";
import { logOperation } from "@/lib/services/logger";
import { disconnectTiktok } from "@/lib/services/tiktok";
import { findSocialByExternalId, markSocialPublished } from "@/lib/services/social";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * TikTok webhook receiver (register this URL in the developer portal). Verifies
 * the signature when present, then reacts to the two events we care about:
 * authorization removed (prompt reconnect) and post-publish completion.
 */
export async function POST(req: Request) {
  const raw = await req.text();

  // Best-effort signature verification (HMAC-SHA256 of the raw body, client secret).
  const sig = req.headers.get("tiktok-signature") || req.headers.get("x-tiktok-signature") || "";
  if (sig && env.tiktokClientSecret) {
    try {
      const expected = createHmac("sha256", env.tiktokClientSecret).update(raw).digest("hex");
      const provided = sig.replace(/^.*?,?s=/, "").trim();
      const ok = provided.length === expected.length && timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
      if (!ok) {
        await logOperation({ tool: "tiktok.webhook", source: "system", status: "error", summary: "توقيع webhook غير مطابق" });
        // Do not hard-fail during setup; log and continue.
      }
    } catch {
      /* ignore */
    }
  }

  let body: any = {};
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: true });
  }

  const event: string = String(body.event || body.type || "").toLowerCase();
  const content = typeof body.content === "string" ? safeParse(body.content) : body.content || {};

  if (event.includes("authorization") && event.includes("remov")) {
    await disconnectTiktok().catch(() => {});
    await logOperation({ tool: "tiktok.webhook", source: "system", summary: "تيك توك: أُزيلت الصلاحية — يلزم إعادة الربط" });
  } else if (event.includes("publish")) {
    const publishId = content?.publish_id || body.publish_id;
    const status = String(content?.status || "").toUpperCase();
    if (publishId && (status === "PUBLISH_COMPLETE" || event.includes("complete"))) {
      const post = await findSocialByExternalId(String(publishId)).catch(() => null);
      if (post) {
        const vid = Array.isArray(content?.publicly_available_post_id) ? content.publicly_available_post_id[0] : null;
        await markSocialPublished(post.id, vid ? `https://www.tiktok.com/@me/video/${vid}` : null).catch(() => {});
      }
      await logOperation({ tool: "tiktok.webhook", source: "system", summary: `تيك توك: اكتمل نشر ${publishId}` });
    } else {
      await logOperation({ tool: "tiktok.webhook", source: "system", summary: `تيك توك: حدث نشر (${status || event})` });
    }
  }

  return NextResponse.json({ ok: true });
}

function safeParse(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
