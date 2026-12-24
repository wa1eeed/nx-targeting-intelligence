"use server";
import { revalidatePath } from "next/cache";
import { createLandingPage, setLandingStatus, deleteLandingPage, updateLandingPage } from "@/lib/services/landing-pages";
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
  await setLandingStatus(id, status, "ui");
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
