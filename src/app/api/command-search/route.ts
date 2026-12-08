import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Fast cross-entity search for the ⌘K command palette. */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ companies: [], opportunities: [], campaigns: [] });

  const [companies, opportunities, campaigns] = await Promise.all([
    prisma.company.findMany({
      where: { OR: [{ nameAr: { contains: q, mode: "insensitive" } }, { nameEn: { contains: q, mode: "insensitive" } }, { domain: { contains: q, mode: "insensitive" } }, { sector: { contains: q, mode: "insensitive" } }] },
      select: { id: true, nameAr: true, nameEn: true, sector: true, city: true },
      take: 6,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.opportunity.findMany({
      where: { OR: [{ need: { contains: q, mode: "insensitive" } }, { company: { nameAr: { contains: q, mode: "insensitive" } } }, { company: { nameEn: { contains: q, mode: "insensitive" } } }] },
      select: { id: true, need: true, status: true, company: { select: { nameAr: true, nameEn: true } } },
      take: 6,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.campaign.findMany({
      where: { name: { contains: q, mode: "insensitive" } },
      select: { id: true, name: true, status: true },
      take: 5,
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  return NextResponse.json({
    companies: companies.map((c) => ({ id: c.id, title: c.nameAr || c.nameEn || "—", subtitle: [c.sector, c.city].filter(Boolean).join(" · "), href: `/targeting/${c.id}` })),
    opportunities: opportunities.map((o) => ({ id: o.id, title: o.need, subtitle: o.company?.nameAr || o.company?.nameEn || "", href: `/opportunities/${o.id}` })),
    campaigns: campaigns.map((c) => ({ id: c.id, title: c.name, subtitle: "", href: `/campaigns/${c.id}` })),
  });
}
