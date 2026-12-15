import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLandingPageBySlug, incrementLandingViews } from "@/lib/services/landing-pages";
import { sanitizeLandingHtml } from "@/lib/sanitize-landing";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const page = await getLandingPageBySlug(params.slug);
  if (!page) return { title: "صفحة غير موجودة" };
  const published = page.status === "published";
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription || undefined,
    robots: published ? undefined : { index: false, follow: false },
    openGraph: { title: page.seoTitle || page.title, description: page.seoDescription || undefined, type: "website" },
  };
}

/** Public render of a landing page. Published pages are visible to everyone; a draft is
 *  visible only to an authenticated admin (as a pre-publish preview) and never counted or
 *  indexed — to the public it 404s. The stored HTML is sanitised before it reaches the
 *  browser. */
export default async function LandingPublicPage({ params }: { params: { slug: string } }) {
  const page = await getLandingPageBySlug(params.slug);
  if (!page) notFound();

  const published = page.status === "published";
  if (!published) {
    const session = await getSession();
    if (!session) notFound(); // drafts are invisible to the public
  } else {
    await incrementLandingViews(page.slug);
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
    </main>
  );
}
