import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { opportunityStatusLabel } from "@/lib/labels";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Quote a CSV cell: wrap in double-quotes and escape inner quotes; keep newlines
 *  inside the quoted cell. null/undefined become empty. */
function cell(v: unknown): string {
  if (v == null) return "";
  const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}
function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(cell).join(","), ...rows.map((r) => r.map(cell).join(","))];
  // UTF-8 BOM so Excel reads the Arabic correctly.
  return "﻿" + lines.join("\r\n");
}
const contractLabel = (c: string | null) =>
  c === "monthly" ? "اشتراك شهري" : c === "yearly" ? "اشتراك سنوي" : c === "one_time" ? "مرة واحدة" : "";

export async function GET(_req: Request, { params }: { params: { kind: string } }) {
  const session = await getSession();
  if (!session) return new Response("unauthorized", { status: 401 });

  const kind = params.kind;
  let filename = "export";
  let csv = "";

  if (kind === "opportunities") {
    const opps = await prisma.opportunity.findMany({
      orderBy: { createdAt: "desc" },
      include: { company: { select: { nameAr: true } }, campaign: { select: { name: true } } },
    });
    filename = "opportunities";
    csv = toCsv(
      ["العميل المحتمل", "الحاجة", "الحالة", "الحملة", "درجة التأهيل", "القيمة التقديرية (ر.س)", "الإجراء التالي", "تاريخ المتابعة", "سبب النتيجة", "تاريخ الإنشاء"],
      opps.map((o) => [
        o.company?.nameAr ?? "",
        o.need,
        opportunityStatusLabel[o.status] ?? o.status,
        o.campaign?.name ?? "",
        o.qualificationScore,
        o.estimatedValue ?? "",
        o.nextAction ?? "",
        o.followupAt ?? "",
        o.outcomeReason ?? "",
        o.createdAt,
      ]),
    );
  } else if (kind === "deals") {
    const deals = await prisma.opportunity.findMany({
      where: { status: "Won" },
      orderBy: { dealClosedAt: "desc" },
      include: { company: { select: { nameAr: true } }, campaign: { select: { name: true } } },
    });
    const annualSar = (o: (typeof deals)[number]) =>
      o.dealValue != null ? (o.dealContractType === "monthly" ? o.dealValue * 12 : o.dealValue) / 100 : o.estimatedValue ?? 0;
    filename = "deals";
    csv = toCsv(
      ["العميل المحتمل", "المنتج", "الحاجة", "قيمة الصفقة (ر.س)", "نوع العقد", "القيمة السنوية (ر.س)", "الحملة", "تاريخ الإغلاق"],
      deals.map((o) => [
        o.company?.nameAr ?? "",
        o.dealProduct ?? "",
        o.need,
        o.dealValue != null ? o.dealValue / 100 : o.estimatedValue ?? "",
        contractLabel(o.dealContractType),
        annualSar(o),
        o.campaign?.name ?? "",
        o.dealClosedAt ?? "",
      ]),
    );
  } else if (kind === "companies") {
    const companies = await prisma.company.findMany({ orderBy: { createdAt: "desc" } });
    filename = "companies";
    csv = toCsv(
      ["الاسم", "الاسم الإنجليزي", "القطاع", "المدينة", "الملاءمة", "البريد", "الجوال/واتساب", "المصدر", "مؤرشفة", "تاريخ الإنشاء"],
      companies.map((c) => [
        c.nameAr,
        c.nameEn ?? "",
        c.sector ?? "",
        c.city ?? "",
        c.fitRating ?? "",
        c.email || c.salesEmail || c.procurementEmail || c.adminEmail || "",
        c.mobile || c.whatsapp || c.phone || "",
        c.discoverySource ?? "",
        c.archived ? "نعم" : "لا",
        c.createdAt,
      ]),
    );
  } else {
    return new Response("unknown export kind", { status: 400 });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nx-${filename}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
