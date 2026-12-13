import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Saudi phone numbers are stored in several shapes (05xxxxxxxx, +9665xxxxxxxx,
 *  9665xxxxxxxx). Searching for the core 9-digit sequence matches them all via
 *  `contains`. Returns digit fragments to OR across phone fields. */
function phoneFragments(q: string): string[] {
  const d = q.replace(/\D/g, "");
  if (d.length < 4) return [];
  let core = d;
  if (core.startsWith("00966")) core = core.slice(5);
  else if (core.startsWith("966")) core = core.slice(3);
  core = core.replace(/^0/, "");
  return [...new Set([d, core])].filter((s) => s.length >= 4);
}

/** Fast cross-entity search for the ⌘K command palette and mobile search —
 *  matches name (ar/en), domain, sector, and all email/phone channels, plus
 *  messages by recipient/sender/subject. */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ companies: [], opportunities: [], campaigns: [], messages: [] });

  const ci = { contains: q, mode: "insensitive" as const };
  const phones = phoneFragments(q);
  const phoneOr = (fields: string[]) =>
    phones.flatMap((p) => fields.map((f) => ({ [f]: { contains: p } })));

  // A company matches on name/domain/sector, any email channel, any phone channel,
  // or through one of its contacts (email / phone / name).
  const companyWhere = {
    OR: [
      { nameAr: ci }, { nameEn: ci }, { domain: ci }, { sector: ci },
      { email: ci }, { salesEmail: ci }, { procurementEmail: ci }, { adminEmail: ci },
      ...phoneOr(["phone", "mobile", "whatsapp"]),
      { contacts: { some: { OR: [{ email: ci }, { name: ci }, ...phoneOr(["phone", "mobile", "whatsapp"])] } } },
    ],
  };

  const [companies, opportunities, campaigns, messages] = await Promise.all([
    prisma.company.findMany({
      where: companyWhere,
      select: { id: true, nameAr: true, nameEn: true, sector: true, city: true, email: true, salesEmail: true },
      take: 6,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.opportunity.findMany({
      where: {
        OR: [
          { need: ci },
          { company: { is: companyWhere } },
        ],
      },
      select: { id: true, need: true, status: true, company: { select: { nameAr: true, nameEn: true } } },
      take: 6,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.campaign.findMany({
      where: { name: ci },
      select: { id: true, name: true, status: true },
      take: 5,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.emailMessage.findMany({
      where: { OR: [{ toEmail: ci }, { fromEmail: ci }, { subject: ci }] },
      select: {
        id: true, subject: true, toEmail: true, direction: true, opportunityId: true,
        company: { select: { nameAr: true, nameEn: true } },
      },
      take: 6,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json({
    companies: companies.map((c) => ({
      id: c.id,
      title: c.nameAr || c.nameEn || "—",
      subtitle: [c.sector, c.city, c.email || c.salesEmail].filter(Boolean).join(" · "),
      href: `/targeting/${c.id}`,
    })),
    opportunities: opportunities.map((o) => ({
      id: o.id,
      title: o.need,
      subtitle: o.company?.nameAr || o.company?.nameEn || "",
      href: `/opportunities/${o.id}`,
    })),
    campaigns: campaigns.map((c) => ({ id: c.id, title: c.name, subtitle: "", href: `/campaigns/${c.id}` })),
    messages: messages.map((m) => ({
      id: m.id,
      title: m.subject || "(بلا موضوع)",
      subtitle: [m.direction === "Inbound" ? "وارد" : "صادر", m.toEmail, m.company?.nameAr || m.company?.nameEn].filter(Boolean).join(" · "),
      href: m.opportunityId ? `/opportunities/${m.opportunityId}` : "/messages",
    })),
  });
}
