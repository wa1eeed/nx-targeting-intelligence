"use server";
import { revalidatePath } from "next/cache";
import { createLandingPage, setLandingStatus, deleteLandingPage, updateLandingPage, duplicateLandingPage, captureLandingLead, saveLandingSections } from "@/lib/services/landing-pages";
import { setFlash } from "@/lib/flash";
import { logOperation } from "@/lib/services/logger";

export async function createLandingPageAction(formData: FormData): Promise<void> {
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const campaignId = String(formData.get("campaignId") ?? "").trim();
  if (!title) return;
  await createLandingPage({ title, slug: slug || undefined, campaignId: campaignId || undefined }, "ui");
  setFlash("أُنشئت صفحة الهبوط كمسودة");
  revalidatePath("/landing-pages");
}

export async function setLandingStatusAction(id: string, status: "draft" | "published"): Promise<void> {
  try {
    await setLandingStatus(id, status, "ui");
  } catch (e) {
    setFlash(e instanceof Error ? e.message : "تعذّر تغيير حالة النشر", "error");
    revalidatePath("/landing-pages");
    return;
  }
  await logOperation({ tool: "ui.landing_status", source: "ui", summary: `صفحة هبوط ${id} ← ${status}` });
  setFlash(status === "published" ? "نُشرت صفحة الهبوط — صارت عامة على رابطها" : "أُلغي نشر صفحة الهبوط", "info");
  revalidatePath("/landing-pages");
}

export async function deleteLandingPageAction(id: string): Promise<void> {
  await deleteLandingPage(id);
  await logOperation({ tool: "ui.delete_landing", source: "ui", summary: `حذف صفحة هبوط ${id}` });
  setFlash("حُذفت صفحة الهبوط", "info");
  revalidatePath("/landing-pages");
}

export async function linkLandingCampaignAction(id: string, campaignId: string | null): Promise<void> {
  await updateLandingPage(id, { campaignId }, "ui");
  revalidatePath("/landing-pages");
}

/** Attach/detach a landing page from the campaign side (revalidates that campaign). */
export async function setLandingCampaignAction(pageId: string, campaignId: string | null, revalidateCampaignId?: string): Promise<void> {
  await updateLandingPage(pageId, { campaignId }, "ui");
  revalidatePath("/landing-pages");
  if (revalidateCampaignId) revalidatePath(`/campaigns/${revalidateCampaignId}`);
}

/** FormData wrappers so ConfirmAction can guard publish/delete (Wave 5). */
export async function setLandingStatusFormAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") === "published" ? "published" : "draft";
  if (id) await setLandingStatusAction(id, status);
}
export async function deleteLandingPageFormAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (id) await deleteLandingPageAction(id);
}

export async function duplicateLandingPageAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const page = await duplicateLandingPage(id);
  setFlash(`نُسخت الصفحة كمسودة: /landing/${page.slug}`);
  revalidatePath("/landing-pages");
}

export async function saveLandingSeoAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await updateLandingPage(id, {
    title: String(formData.get("title") ?? "").trim() || undefined,
    seoTitle: String(formData.get("seoTitle") ?? "").trim() || null,
    seoDescription: String(formData.get("seoDescription") ?? "").trim() || null,
    ogImage: String(formData.get("ogImage") ?? "").trim() || null,
  }, "ui");
  setFlash("حُفظت بيانات SEO للصفحة");
  revalidatePath("/landing-pages");
}

/** Public lead form on /landing/[slug]. Stores + notifies in-platform only. */
export async function submitLandingLeadAction(_prev: unknown, formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const res = await captureLandingLead(slug, {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    message: String(formData.get("message") ?? ""),
    honeypot: String(formData.get("website") ?? ""),
    utm: Object.fromEntries(["utm_source","utm_medium","utm_campaign","utm_content"].map((k) => [k, String(formData.get(k) ?? "")]).filter(([, v]) => v)),
  });
  if (!res.ok) return { error: res.error === "spam" ? "تعذّر الإرسال." : res.error };
  return { ok: true, duplicate: res.duplicate };
}

export async function saveLandingSectionsAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await saveLandingSections(id, {
    heroTitle: String(formData.get("heroTitle") ?? "").trim(),
    heroSub: String(formData.get("heroSub") ?? "").trim(),
    features: String(formData.get("features") ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
    ctaText: String(formData.get("ctaText") ?? "").trim() || "ابدأ الآن",
    ctaUrl: String(formData.get("ctaUrl") ?? "").trim(),
    showForm: formData.get("showForm") === "on",
  });
  setFlash("حُفظت أقسام الصفحة");
  revalidatePath("/landing-pages");
}
