import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cookies, headers } from "next/headers";
import { getLandingPageBySlug, incrementLandingViews } from "@/lib/services/landing-pages";
import { sanitizeLandingHtml } from "@/lib/sanitize-landing";
import { shouldCountView, landingThumbnail } from "@/lib/landing-gate";
import { getSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { LandingLeadForm } from "../lead-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const page: any = await getLandingPageBySlug(params.slug);
  // Absolute title: the internal "NX Targeting" template never reaches a prospect.
  if (!page) return { title: { absolute: "صفحة غير موجودة" }, robots: { index: false, follow: false } };
  const published = page.status === "published";
  const title = page.seoTitle || page.title;
  const description = page.seoDescription || undefined;
  const canonical = `${env.appUrl.replace(/\/$/, "")}/landing/${page.slug}`;
  const image = page.ogImage || landingThumbnail(page.html) || undefined;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: published ? undefined : { index: false, follow: false },
    openGraph: { title, description, type: "website", url: canonical, ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

/** Public render. Published = everyone + lead form + deduped/bot-guarded
 *  view count. Draft = authenticated preview only, never counted/indexed. */
export default async function LandingPublicPage({ params }: { params: { slug: string } }) {
  const page: any = await getLandingPageBySlug(params.slug);
  if (!page) notFound();

  const published = page.status === "published";
  if (!published) {
    const session = await getSession();
    if (!session) notFound();
  } else {
    const ua = headers().get("user-agent");
    const cookieName = `lp_view_${page.slug}`;
    const last = Number(cookies().get(cookieName)?.value ?? 0) || null;
    if (shouldCountView({ userAgent: ua, lastCountedAt: last })) {
      await incrementLandingViews(page.slug);
      try {
        cookies().set(cookieName, String(Date.now()), { maxAge: 6 * 3600, httpOnly: true, sameSite: "lax", path: `/landing/${page.slug}` });
      } catch { /* cookie set may fail in some render paths; count already done */ }
    }
  }

  const html = sanitizeLandingHtml(page.html || "");
  return (
    <main dir="rtl" className="min-h-dvh bg-white text-neutral-900">
      {!published ? (
        <div className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-center text-[13px] font-semibold text-amber-950">
          معاينة مسودة — هذه الصفحة غير منشورة ولا يراها العامة حتى تنشرها.
        </div>
      ) : null}
      {html.trim() ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <div className="mx-auto max-w-xl px-6 py-24 text-center text-neutral-500">
          <p className="text-lg font-semibold">هذه الصفحة قيد الإعداد.</p>
        </div>
      )}
      {published && (page.sections as any)?.showForm !== false ? <LandingLeadForm slug={page.slug} /> : null}
    </main>
  );
}
