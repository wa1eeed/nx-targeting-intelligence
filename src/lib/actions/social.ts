"use server";
import { revalidatePath } from "next/cache";
import {
  upsertSocialPost,
  setSocialStatus,
  deleteSocialPost,
  getSocialPost,
  recordTiktokPublish,
  markSocialPublished,
  scheduleSocialPublish,
  type SocialStatus,
} from "@/lib/services/social";
import { disconnectTiktok, publishToTiktok, fetchPublishStatus, type PublishOptions } from "@/lib/services/tiktok";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";

function parseJson<T>(fd: FormData, key: string, fallback: T): T {
  const raw = fd.get(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

export async function saveSocialPostAction(formData: FormData) {
  const id = String(formData.get("id") ?? "").trim() || undefined;
  const caption = String(formData.get("caption") ?? "").trim();
  if (!caption) {
    setFlash("اكتب نص المنشور (caption) أولاً", "error");
    return;
  }
  const hashtagsRaw = String(formData.get("hashtags") ?? "");
  const post = await upsertSocialPost({
    id,
    platform: String(formData.get("platform") ?? "tiktok"),
    kind: (String(formData.get("kind") ?? "slideshow") as any),
    title: String(formData.get("title") ?? "").trim() || null,
    caption,
    hashtags: hashtagsRaw.split(/[\s,]+/).filter(Boolean),
    media: parseJson(formData, "media", []),
    companyId: String(formData.get("companyId") ?? "").trim() || null,
    opportunityId: String(formData.get("opportunityId") ?? "").trim() || null,
    campaignId: String(formData.get("campaignId") ?? "").trim() || null,
    createdBy: "ui",
  });
  await logOperation({ tool: "ui.save_social_post", source: "ui", summary: `${id ? "تحديث" : "إنشاء"} منشور ${post.platform}` });
  setFlash(id ? "حُفظ المنشور" : "أُنشئ المنشور");
  revalidatePath("/social");
}

export async function setSocialStatusAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as SocialStatus;
  if (!id || !status) return;
  await setSocialStatus(id, status);
  await logOperation({ tool: "ui.social_status", source: "ui", summary: `حالة منشور ${id} → ${status}` });
  const msg =
    status === "ready" ? "المنشور جاهز للنشر" : status === "published" ? "عُلّم المنشور كمنشور" : status === "draft" ? "أُعيد إلى مسودة" : "حُدّثت الحالة";
  setFlash(msg, "info");
  revalidatePath("/social");
}

export async function deleteSocialPostAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await deleteSocialPost(id);
  setFlash("حُذف المنشور", "info");
  revalidatePath("/social");
}

export async function disconnectTiktokAction() {
  await disconnectTiktok();
  await logOperation({ tool: "ui.tiktok_disconnect", source: "ui", summary: "فصل حساب تيك توك" });
  setFlash("فُصل حساب تيك توك", "info");
  revalidatePath("/social");
}

const ON = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";

/** Publish a post to TikTok (inbox draft or direct post). */
export async function publishToTiktokAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const post = await getSocialPost(id);
  if (!post) {
    setFlash("المنشور غير موجود", "error");
    return;
  }
  const opts: PublishOptions = {
    mode: String(formData.get("mode") ?? "inbox") === "direct" ? "direct" : "inbox",
    privacyLevel: String(formData.get("privacyLevel") ?? "SELF_ONLY"),
    disableComment: ON(formData, "disableComment"),
    disableDuet: ON(formData, "disableDuet"),
    disableStitch: ON(formData, "disableStitch"),
    yourBrand: ON(formData, "yourBrand"),
    brandedContent: ON(formData, "brandedContent"),
  };

  // Scheduled publish: store options and let the internal cron publish at the due time.
  const scheduledRaw = String(formData.get("scheduledAt") ?? "").trim();
  if (scheduledRaw) {
    const when = new Date(scheduledRaw);
    if (!Number.isNaN(when.getTime()) && when.getTime() > Date.now()) {
      await scheduleSocialPublish(id, when, opts as any);
      await logOperation({ tool: "ui.tiktok_schedule", source: "ui", summary: `جدولة نشر ${id} في ${when.toISOString()}` });
      setFlash(`جُدول النشر على تيك توك (${when.toLocaleString("ar-SA")})`);
      revalidatePath("/social");
      return;
    }
  }

  const res = await publishToTiktok(
    { caption: post.caption, hashtags: (post.hashtags as string[]) ?? [], kind: post.kind, media: (post.media as any) ?? [] },
    opts,
  );
  await logOperation({
    tool: "ui.tiktok_publish",
    source: "ui",
    status: res.ok ? "ok" : "error",
    summary: res.ok ? `نشر منشور ${id} (${opts.mode})` : `فشل نشر ${id}: ${res.error}`,
  });
  if (res.ok && res.publishId) {
    await recordTiktokPublish(id, res.publishId);
    setFlash(opts.mode === "inbox" ? "أُرسل إلى مسودات تيك توك — أكمِل النشر من التطبيق" : "أُرسل للنشر على تيك توك (قيد المعالجة)");
  } else {
    setFlash(`تعذّر النشر: ${res.error ?? "خطأ"}`, "error");
  }
  revalidatePath("/social");
}

/** Poll TikTok for the processing status of a submitted post. */
export async function refreshTiktokStatusAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const publishId = String(formData.get("publishId") ?? "");
  if (!id || !publishId) return;
  const res = await fetchPublishStatus(publishId);
  if (res.ok && res.status === "PUBLISH_COMPLETE") {
    const url = Array.isArray(res.data?.publicly_available_post_id) && res.data.publicly_available_post_id[0]
      ? `https://www.tiktok.com/@me/video/${res.data.publicly_available_post_id[0]}`
      : null;
    await markSocialPublished(id, url);
    setFlash("اكتمل النشر على تيك توك");
  } else if (res.ok) {
    setFlash(`الحالة: ${res.status ?? "قيد المعالجة"}`, "info");
  } else {
    setFlash(`تعذّر جلب الحالة: ${res.error ?? "خطأ"}`, "error");
  }
  revalidatePath("/social");
}

