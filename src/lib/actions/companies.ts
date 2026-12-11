"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { upsertCompany, upsertContact, deleteCompany, setCompanyArchived } from "@/lib/services/companies";
import { upsertOpportunity } from "@/lib/services/opportunities";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";
import { prisma } from "@/lib/prisma";

const str = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v || undefined;
};

const SOCIAL_KEYS = ["linkedin", "x", "instagram", "facebook", "snapchat", "tiktok", "youtube"];

export async function saveCompanyAction(formData: FormData) {
  const social: Record<string, string> = {};
  for (const k of SOCIAL_KEYS) {
    const v = str(formData, `social_${k}`);
    if (v) social[k] = v;
  }
  const r = await upsertCompany({
    id: str(formData, "id"),
    nameEn: str(formData, "nameEn"),
    nameAr: str(formData, "nameAr"),
    sector: str(formData, "sector"),
    activity: str(formData, "activity"),
    description: str(formData, "description"),
    country: str(formData, "country"),
    region: str(formData, "region"),
    city: str(formData, "city"),
    address: str(formData, "address"),
    website: str(formData, "website"),
    email: str(formData, "email"),
    salesEmail: str(formData, "salesEmail"),
    procurementEmail: str(formData, "procurementEmail"),
    adminEmail: str(formData, "adminEmail"),
    phone: str(formData, "phone"),
    mobile: str(formData, "mobile"),
    whatsapp: str(formData, "whatsapp"),
    whatsappLink: str(formData, "whatsappLink"),
    mapsUrl: str(formData, "mapsUrl"),
    contactFormUrl: str(formData, "contactFormUrl"),
    supplierRegUrl: str(formData, "supplierRegUrl"),
    socialLinks: Object.keys(social).length ? social : undefined,
    commercialReg: str(formData, "commercialReg"),
    companySize: str(formData, "companySize"),
    discoverySource: str(formData, "discoverySource") ?? "إدخال يدوي",
    notes: str(formData, "notes"),
  });
  await logOperation({ tool: "ui.save_company", source: "ui", summary: `حفظ شركة: ${r.company.nameEn}` });
  revalidatePath("/targeting");
  revalidatePath(`/targeting/${r.company.id}`);
  return { id: r.company.id };
}

export async function deleteCompanyAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const redirectTo = String(formData.get("redirectTo") ?? "");
  if (!id) return;
  const c = await deleteCompany(id);
  await logOperation({ tool: "ui.delete_company", source: "ui", summary: `حذف شركة: ${c?.nameEn ?? id}` });
  revalidatePath("/targeting");
  if (redirectTo) redirect(redirectTo);
}

export async function archiveCompanyAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const archived = String(formData.get("archived") ?? "") === "true";
  const reason = String(formData.get("reason") ?? "").trim() || undefined;
  if (!id) return;
  const c = await setCompanyArchived(id, archived, reason);
  await logOperation({ tool: "ui.archive_company", source: "ui", summary: `${archived ? "أرشفة" : "استعادة"} شركة: ${c?.nameEn ?? id}` });
  setFlash(archived ? "أُرشفت الشركة" : "أُعيدت الشركة للنشاط", "info");
  revalidatePath("/targeting");
  revalidatePath(`/targeting/${id}`);
}

export async function bulkArchiveCompaniesAction(ids: string[], archived: boolean) {
  const clean = Array.from(new Set((ids || []).filter(Boolean)));
  if (!clean.length) return { count: 0 };
  for (const id of clean) await setCompanyArchived(id, archived);
  await logOperation({ tool: "ui.bulk_archive_company", source: "ui", summary: `${archived ? "أرشفة" : "استعادة"} ${clean.length} شركة (جماعي)` });
  setFlash(`${archived ? "أُرشفت" : "أُعيدت"} ${clean.length} شركة`, "info");
  revalidatePath("/targeting");
  return { count: clean.length };
}

export async function bulkAddCompaniesToCampaignAction(ids: string[], campaignId: string) {
  const clean = Array.from(new Set((ids || []).filter(Boolean)));
  if (!clean.length || !campaignId) return { count: 0 };
  await prisma.campaign.update({
    where: { id: campaignId },
    data: { companies: { connect: clean.map((id) => ({ id })) } },
  });
  await logOperation({ tool: "ui.bulk_add_to_campaign", source: "ui", summary: `إضافة ${clean.length} شركة لحملة (جماعي)` });
  setFlash(`أُضيفت ${clean.length} شركة للحملة`, "success");
  revalidatePath("/targeting");
  return { count: clean.length };
}

export async function saveContactAction(formData: FormData) {
  const companyId = String(formData.get("companyId") ?? "");
  if (!companyId) return;
  await upsertContact({
    id: str(formData, "id"),
    companyId,
    name: str(formData, "name"),
    title: str(formData, "title"),
    department: str(formData, "department"),
    email: str(formData, "email"),
    phone: str(formData, "phone"),
    mobile: str(formData, "mobile"),
    whatsapp: str(formData, "whatsapp"),
    profileUrl: str(formData, "profileUrl"),
    source: str(formData, "source") ?? "إدخال يدوي",
  });
  await logOperation({ tool: "ui.save_contact", source: "ui", summary: `حفظ جهة اتصال لشركة ${companyId}` });
  revalidatePath(`/targeting/${companyId}`);
}

export async function saveOpportunityAction(formData: FormData) {
  const companyId = String(formData.get("companyId") ?? "");
  const need = String(formData.get("need") ?? "").trim();
  if (!companyId || !need) return;
  const score = Number(formData.get("qualificationScore"));
  await upsertOpportunity({
    id: str(formData, "id"),
    companyId,
    need,
    targetingReason: str(formData, "targetingReason"),
    product: str(formData, "product"),
    outreachStrategy: str(formData, "outreachStrategy"),
    qualificationScore: Number.isFinite(score) ? score : 0,
    priority: String(formData.get("priority") ?? "Medium"),
    status: String(formData.get("status") ?? "New"),
    campaignId: str(formData, "campaignId") ?? null,
  });
  await logOperation({ tool: "ui.save_opportunity", source: "ui", summary: `حفظ فرصة لشركة ${companyId}` });
  revalidatePath(`/targeting/${companyId}`);
  revalidatePath("/targeting");
}
