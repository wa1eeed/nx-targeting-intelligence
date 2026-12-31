/** Section-based landing builder (owner 2026-12-31), generic white-label:
 *  hero, features, CTA, form — same method as NX marketing landings,
 *  no tenant-specific copy. Sections render to sanitized-safe HTML. */
export type LandingSections = {
  heroTitle: string;
  heroSub: string;
  features: string[];
  ctaText: string;
  ctaUrl: string;
  showForm: boolean;
};

export const emptySections = (title = ""): LandingSections => ({
  heroTitle: title, heroSub: "", features: [], ctaText: "ابدأ الآن", ctaUrl: "", showForm: true,
});

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Unique tracked URL per page: UTM identifies page + campaign in analytics
 *  and in captured-lead UTM. Used by copy-link and campaign messages. */
export function trackedLandingUrl(base: string, slug: string, campaignId?: string | null): string {
  const u = new URL(`${base.replace(/\/$/, "")}/landing/${slug}`);
  u.searchParams.set("utm_source", "isales");
  u.searchParams.set("utm_medium", "landing");
  u.searchParams.set("utm_campaign", campaignId || slug);
  u.searchParams.set("utm_content", slug);
  return u.toString();
}

export function renderSectionsHtml(s: LandingSections, slug: string): string {
  const ctaTarget = s.ctaUrl.trim() || "#lead-form";
  const ctaHref = `/api/landing/click?slug=${encodeURIComponent(slug)}&to=${encodeURIComponent(ctaTarget)}`;
  const features = s.features.filter(Boolean).slice(0, 8);
  return `<section style="max-width:880px;margin:0 auto;padding:64px 24px;text-align:center;font-family:inherit">
<h1 style="font-size:40px;line-height:1.25;margin:0 0 16px">${esc(s.heroTitle)}</h1>
${s.heroSub ? `<p style="font-size:18px;line-height:1.8;color:#444;margin:0 0 28px">${esc(s.heroSub)}</p>` : ""}
<a href="${esc(ctaHref)}" style="display:inline-block;background:#0f766e;color:#fff;padding:14px 34px;border-radius:12px;font-weight:800;text-decoration:none">${esc(s.ctaText || "ابدأ الآن")}</a>
</section>
${features.length ? `<section style="max-width:880px;margin:0 auto;padding:8px 24px 56px"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px">${features.map((f) => `<div style="border:1px solid #e5e7eb;border-radius:14px;padding:20px;font-size:16px;line-height:1.7">${esc(f)}</div>`).join("")}</div></section>` : ""}
<section style="max-width:880px;margin:0 auto;padding:0 24px 72px;text-align:center">
<a href="${esc(ctaHref)}" style="display:inline-block;background:#0f766e;color:#fff;padding:14px 34px;border-radius:12px;font-weight:800;text-decoration:none">${esc(s.ctaText || "ابدأ الآن")}</a>
</section>`;
}
