import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** CTA click tracking: count then redirect to the CTA target.
 *  Only http(s) or same-site anchor targets are honoured. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get("slug") ?? "";
  const to = url.searchParams.get("to") ?? "";
  if (slug) {
    await prisma.landingPage.updateMany({
      where: { slug, status: "published" },
      data: { clicks: { increment: 1 } } as any,
    }).catch(() => null);
  }
  const safe = /^https?:\/\//i.test(to) ? to : to.startsWith("#") ? `/landing/${slug}${to}` : `/landing/${slug}`;
  return NextResponse.redirect(new URL(safe, url.origin));
}
