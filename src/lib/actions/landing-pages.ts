"use server";
import { revalidatePath } from "next/cache";
import { createLandingPage, setLandingStatus, deleteLandingPage, updateLandingPage } from "@/lib/services/landing-pages";

export async function createLandingPageAction(formData: FormData): Promise<void> {
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const campaignId = String(formData.get("campaignId") ?? "").trim();
  if (!title) return;
  await createLandingPage({ title, slug: slug || undefined, campaignId: campaignId || undefined }, "ui");
  revalidatePath("/landing-pages");
}

export async function setLandingStatusAction(id: string, status: "draft" | "published"): Promise<void> {
  await setLandingStatus(id, status, "ui");
  revalidatePath("/landing-pages");
}

export async function deleteLandingPageAction(id: string): Promise<void> {
  await deleteLandingPage(id);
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
