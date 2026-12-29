import { prisma } from "@/lib/prisma";
import { matchSettingsEntries, OPPORTUNITY_STATUS_LABEL } from "@/lib/metrics";
import { opportunityDisplayName } from "@/lib/opportunity-display";

// Arabic status labels — raw English enums never reach the UI (UX standard).
const CAMPAIGN_STATUS_LABEL: Record<string,string> = { Draft:"مسودة", Active:"شغالة", Paused:"موقوفة", Completed:"منتهية", Archived:"مؤرشفة" };
const TASK_STATUS_LABEL: Record<string,string> = { Pending:"بانتظار التنفيذ", Running:"قيد التنفيذ", Completed:"منجزة", Failed:"فشلت", Cancelled:"ملغية" };
const SOCIAL_STATUS_LABEL: Record<string,string> = { draft:"مسودة", ready:"جاهز", scheduled:"مجدول", published:"منشور", failed:"فشل النشر" };

/**
 * Wave 4 — ONE unified search behind both ⌘K (/api/command-search) and the
 * /search page, so both surfaces return the same groups: companies,
 * opportunities, campaigns, messages, landing pages, social posts, tasks,
 * and settings sections. Scope is stated honestly in the UI
 * (SEARCH_SCOPE_LABEL) — message bodies/attachments are not searched.
 */
export type SearchItem = { id: string; title: string; subtitle: string; href: string };
export type SearchGroups = {
  companies: SearchItem[];
  opportunities: SearchItem[];
  campaigns: SearchItem[];
  messages: SearchItem[];
  landingPages: SearchItem[];
  socialPosts: SearchItem[];
  tasks: SearchItem[];
  settings: SearchItem[];
};
export const EMPTY_SEARCH: SearchGroups = {
  companies: [], opportunities: [], campaigns: [], messages: [],
  landingPages: [], socialPosts: [], tasks: [], settings: [],
};
export const searchTotal = (g: SearchGroups) => Object.values(g).reduce((s, x) => s + x.length, 0);

export { phoneFragments } from "@/lib/metrics";
import { phoneFragments } from "@/lib/metrics";

export async function unifiedSearch(qRaw: string, perGroup = 6): Promise<SearchGroups> {
  const q = qRaw.trim();
  if (q.length < 2) return EMPTY_SEARCH;
  const ci = { contains: q, mode: "insensitive" as const };
  const phones = phoneFragments(q);
  const phoneOr = (fields: string[]) => phones.flatMap((p) => fields.map((f) => ({ [f]: { contains: p } })));

  const companyWhere = {
    OR: [
      { nameAr: ci }, { nameEn: ci }, { domain: ci }, { sector: ci },
      { email: ci }, { salesEmail: ci }, { procurementEmail: ci }, { adminEmail: ci },
      ...phoneOr(["phone", "mobile", "whatsapp"]),
      { contacts: { some: { OR: [{ email: ci }, { name: ci }, ...phoneOr(["phone", "mobile", "whatsapp"])] } } },
    ],
  };

  const [companies, opportunities, campaigns, messages, landingPages, socialPosts, tasks] = await Promise.all([
    prisma.company.findMany({
      where: companyWhere,
      select: { id: true, nameAr: true, nameEn: true, sector: true, city: true, email: true, salesEmail: true },
      take: perGroup, orderBy: { updatedAt: "desc" },
    }),
    prisma.opportunity.findMany({
      where: { OR: [{ need: ci }, { company: { is: companyWhere } }] },
      select: { id: true, need: true, product: true, dealProduct: true, status: true, company: { select: { nameAr: true, nameEn: true } } },
      take: perGroup, orderBy: { updatedAt: "desc" },
    }),
    prisma.campaign.findMany({
      where: { OR: [{ name: ci }, { objective: ci }, { product: ci }] },
      select: { id: true, name: true, status: true },
      take: perGroup, orderBy: { updatedAt: "desc" },
    }),
    prisma.emailMessage.findMany({
      where: { OR: [{ toEmail: ci }, { fromEmail: ci }, { subject: ci }] },
      select: { id: true, subject: true, toEmail: true, direction: true, opportunityId: true, company: { select: { nameAr: true, nameEn: true } } },
      take: perGroup, orderBy: { createdAt: "desc" },
    }),
    prisma.landingPage.findMany({
      where: { OR: [{ title: ci }, { slug: ci }, { seoTitle: ci }] },
      select: { id: true, title: true, slug: true, status: true },
      take: perGroup, orderBy: { updatedAt: "desc" },
    }),
    prisma.socialPost.findMany({
      where: { OR: [{ title: ci }, { caption: ci }] },
      select: { id: true, title: true, caption: true, platform: true, status: true },
      take: perGroup, orderBy: { updatedAt: "desc" },
    }),
    prisma.task.findMany({
      where: { instructions: ci },
      select: { id: true, instructions: true, status: true },
      take: perGroup, orderBy: { createdAt: "desc" },
    }),
  ]);

  return {
    companies: companies.map((c: any) => ({
      id: c.id, title: c.nameAr || c.nameEn || "—",
      subtitle: [c.sector, c.city, c.email || c.salesEmail].filter(Boolean).join(" · "),
      href: `/targeting/${c.id}`,
    })),
    opportunities: opportunities.map((o: any) => ({
      id: o.id, title: opportunityDisplayName(o),
      subtitle: [o.company?.nameAr || o.company?.nameEn, OPPORTUNITY_STATUS_LABEL[o.status] ?? o.status].filter(Boolean).join(" · "),
      href: `/opportunities/${o.id}`,
    })),
    campaigns: campaigns.map((c: any) => ({ id: c.id, title: c.name, subtitle: CAMPAIGN_STATUS_LABEL[c.status] ?? c.status, href: `/campaigns/${c.id}` })),
    messages: messages.map((m: any) => ({
      id: m.id, title: m.subject || "(بلا موضوع)",
      subtitle: [m.direction === "Inbound" ? "وارد" : "صادر", m.toEmail, m.company?.nameAr || m.company?.nameEn].filter(Boolean).join(" · "),
      href: m.opportunityId ? `/opportunities/${m.opportunityId}` : "/messages",
    })),
    landingPages: landingPages.map((p: any) => ({
      id: p.id, title: p.title,
      subtitle: [p.status === "published" ? "منشورة" : "مسودة", `/landing/${p.slug}`].join(" · "),
      href: `/landing-pages?leads=${p.id}`,
    })),
    socialPosts: socialPosts.map((p: any) => ({
      id: p.id, title: p.title || (p.caption || "").slice(0, 80) || "منشور سوشيال",
      subtitle: [p.platform === "tiktok" ? "TikTok" : p.platform, SOCIAL_STATUS_LABEL[p.status] ?? p.status].filter(Boolean).join(" · "),
      href: `/social?status=${p.status}`,
    })),
    tasks: tasks.map((t: any) => ({
      id: t.id, title: t.instructions.slice(0, 100), subtitle: TASK_STATUS_LABEL[t.status] ?? t.status, href: `/tasks/${t.id}`,
    })),
    settings: matchSettingsEntries(q).map((e) => ({ id: e.href, title: e.title, subtitle: "قسم إعدادات", href: e.href })),
  };
}
