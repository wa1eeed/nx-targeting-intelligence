"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { upsertCompany, upsertContact, deleteCompany, setCompanyArchived } from "@/lib/services/companies";
import { upsertOpportunity } from "@/lib/services/opportunities";
import { createEmailDraft, checkEligibility } from "@/lib/services/emails";
import { createTask } from "@/lib/services/tasks";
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
  await logOperation({ tool: "ui.save_company", source: "ui", summary: `حفظ عميل محتمل: ${r.company.nameEn}` });
  revalidatePath("/targeting");
  revalidatePath(`/targeting/${r.company.id}`);
  return { id: r.company.id };
}

/** Add a company the founder knows, assign it to a campaign, and schedule when
 *  outreach starts — all from one screen. De-dups by domain/email; refuses a
 *  suppressed email; creates the opportunity + schedules the first message. */
export async function addCompanyAndStartAction(formData: FormData): Promise<{ ok: boolean; error?: string; companyId?: string }> {
  const s = (k: string) => String(formData.get(k) ?? "").trim() || undefined;
  const nameAr = s("nameAr");
  const nameEn = s("nameEn");
  if (!nameAr && !nameEn) return { ok: false, error: "name_required" };

  const email = s("email")?.toLowerCase();
  const dial = s("dial") || "+966";
  const mobileRaw = s("mobile");
  const mobile = mobileRaw ? `${dial}${mobileRaw.replace(/\D/g, "").replace(/^0/, "")}` : undefined;

  // Eligibility: never add a flow for a suppressed address.
  if (email) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "invalid_email" };
    const elig = await checkEligibility({ toEmail: email });
    if (elig.reasons.includes("suppressed")) return { ok: false, error: "suppressed" };
  }

  // De-dup by email or mobile (domain de-dup is handled inside upsertCompany).
  if (email || mobile) {
    const existing = await prisma.company.findFirst({
      where: { OR: [...(email ? [{ email }, { salesEmail: email }] : []), ...(mobile ? [{ mobile }, { whatsapp: mobile }] : [])] },
      select: { id: true, nameAr: true, nameEn: true },
    });
    if (existing) return { ok: false, error: "duplicate", companyId: existing.id };
  }

  let companyId: string;
  let campaignId: string | undefined;
  try {
  const r = await upsertCompany({
    nameAr, nameEn: nameEn || nameAr, // Arabic name is the required one; mirror it if no English name.
    sector: s("sector"), city: s("city"), country: s("country") ?? "السعودية",
    website: s("website"), salesEmail: email, email, mobile, whatsapp: mobile,
    discoverySource: s("source") ?? "إضافة يدوية",
  });
  companyId = r.company.id;

  campaignId = s("campaignId");
  if (campaignId && (email || mobile)) {
    // Start time: immediately, after a delay, or at a specific Riyadh time.
    const when = s("when") || "now";
    let startAt = new Date();
    if (when === "after") {
      const n = Math.max(1, Number(s("afterValue") || "1"));
      startAt = new Date(Date.now() + n * (s("afterUnit") === "hours" ? 3600000 : 86400000));
    } else if (when === "at") {
      const dt = s("atDatetime");
      if (dt) startAt = new Date(dt);
    }
    const need = s("need") || "فرصة محتملة (إضافة يدوية)";
    const opp = await upsertOpportunity({ companyId, campaignId, need, status: "Qualified", followupAt: startAt.toISOString() }, "ui");
    const opportunityId = opp.opportunity.id;

    if (email) {
      const firstBody = s("firstBody");
      if (firstBody) {
        await createEmailDraft(
          { toEmail: email, subject: s("firstSubject") || `تواصل من فريقنا`, body: firstBody, companyId, opportunityId, campaignId, targetingReason: "إضافة يدوية مع رسالة أولى" },
          "ui",
        );
      } else {
        await createTask({
          instructions: `اكتب الرسالة الأولى وابدأ التواصل مع «${nameAr || nameEn}» ضمن الحملة. موعد البدء مجدول.`,
          type: "Marketing", priority: "High", campaignId, opportunityId, createdBy: "ui",
        });
      }
    }
  }
  } catch (e: any) {
    const msg = String(e?.message ?? "");
    if (msg.includes("opportunity_company_has_no_contact")) return { ok: false, error: "no_contact" };
    return { ok: false, error: "save_failed" };
  }

  await logOperation({ tool: "ui.add_company_and_start", source: "ui", summary: `إضافة عميل محتمل يدوياً${campaignId ? " وجدولة بدء التواصل" : ""}: ${nameAr || nameEn}` });
  setFlash(campaignId ? "أُضيف العميل المحتمل وجُدول بدء التواصل" : "أُضيف العميل المحتمل", "success");
  revalidatePath("/targeting");
  revalidatePath("/opportunities");
  revalidatePath("/followups");
  return { ok: true, companyId };
}

export async function deleteCompanyAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const redirectTo = String(formData.get("redirectTo") ?? "");
  if (!id) return;
  const c = await deleteCompany(id);
  await logOperation({ tool: "ui.delete_company", source: "ui", summary: `حذف عميل محتمل: ${c?.nameEn ?? id}` });
  setFlash("حُذف العميل المحتمل", "info");
  revalidatePath("/targeting");
  if (redirectTo) redirect(redirectTo);
}

export async function archiveCompanyAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const archived = String(formData.get("archived") ?? "") === "true";
  const reason = String(formData.get("reason") ?? "").trim() || undefined;
  if (!id) return;
  const c = await setCompanyArchived(id, archived, reason);
  await logOperation({ tool: "ui.archive_company", source: "ui", summary: `${archived ? "أرشفة" : "استعادة"} عميل محتمل: ${c?.nameEn ?? id}` });
  setFlash(archived ? "أُرشف العميل المحتمل" : "أُعيد العميل المحتمل للنشاط", "info");
  revalidatePath("/targeting");
  revalidatePath(`/targeting/${id}`);
}

export async function bulkArchiveCompaniesAction(ids: string[], archived: boolean) {
  const clean = Array.from(new Set((ids || []).filter(Boolean)));
  if (!clean.length) return { count: 0 };
  for (const id of clean) await setCompanyArchived(id, archived);
  await logOperation({ tool: "ui.bulk_archive_company", source: "ui", summary: `${archived ? "أرشفة" : "استعادة"} ${clean.length} عميل محتمل (جماعي)` });
  setFlash(`${archived ? "أُرشفت" : "أُعيدت"} ${clean.length} عميل محتمل`, "info");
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
  await logOperation({ tool: "ui.bulk_add_to_campaign", source: "ui", summary: `إضافة ${clean.length} عميل محتمل لحملة (جماعي)` });
  setFlash(`أُضيفت ${clean.length} عميل محتمل للحملة`, "success");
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
  await logOperation({ tool: "ui.save_contact", source: "ui", summary: `حفظ جهة اتصال لعميل محتمل ${companyId}` });
  setFlash("حُفظت جهة الاتصال");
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
  await logOperation({ tool: "ui.save_opportunity", source: "ui", summary: `حفظ فرصة لعميل محتمل ${companyId}` });
  revalidatePath(`/targeting/${companyId}`);
  revalidatePath("/targeting");
}
