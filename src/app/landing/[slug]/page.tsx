import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedBySlug, incrementLandingViews } from "@/lib/services/landing-pages";
import { sanitizeLandingHtml } from "@/lib/sanitize-landing";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const page = await getPublishedBySlug(params.slug);
  if (!page) return { title: "صفحة غير موجودة" };
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription || undefined,
    openGraph: { title: page.seoTitle || page.title, description: page.seoDescription || undefined, type: "website" },
  };
}

/** Public, unauthenticated render of a published landing page. The stored HTML is
 *  Claude/founder-authored but sanitised here before it reaches the browser. */
export default async function LandingPublicPage({ params }: { params: { slug: string } }) {
  const page = await getPublishedBySlug(params.slug);
  if (!page) notFound();
  await incrementLandingViews(page.slug);
  const html = sanitizeLandingHtml(page.html || "");
  return (
    <main dir="rtl" className="min-h-dvh bg-white text-neutral-900">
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
