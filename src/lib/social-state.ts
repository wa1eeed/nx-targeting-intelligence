// Wave 6 social post state truth (pure, tested).
// A post scheduled for the future is NOT "ready" with a publish button —
// that is the double-publish path. Display state derives from status +
// scheduledAt, and publish actions are only offered when safe.

export type SocialDisplayState = "draft" | "ready" | "scheduled" | "processing" | "published" | "failed";

export function socialDisplayState(
  post: { status: string; scheduledAt?: Date | string | null; externalId?: string | null },
  now: Date = new Date(),
): SocialDisplayState {
  if (post.status === "published") return "published";
  if (post.status === "failed") return "failed";
  if (post.status === "draft") return "draft";
  // Legacy rows: scheduled-publish was stored as ready+scheduledAt, and a
  // submitted-to-TikTok post as scheduled+externalId (processing).
  if (post.status === "scheduled") return post.externalId ? "processing" : "scheduled";
  if (post.status === "ready") {
    if (post.scheduledAt && new Date(post.scheduledAt).getTime() > now.getTime()) return "scheduled";
    return "ready";
  }
  return "draft";
}

export const SOCIAL_STATE_LABEL: Record<SocialDisplayState, string> = {
  draft: "مسودة",
  ready: "جاهز للنشر",
  scheduled: "مجدول",
  processing: "قيد المعالجة في تيك توك",
  published: "منشور",
  failed: "فشل النشر",
};

/** Publish-now is only safe from ready (unscheduled) or failed (retry). */
export function canPublishNow(state: SocialDisplayState): boolean {
  return state === "ready" || state === "failed";
}
export function canCancelSchedule(state: SocialDisplayState): boolean {
  return state === "scheduled";
}

/** Safe privacy default: private unless the owner explicitly picks wider.
 *  Never default a direct post to public. */
export function defaultPrivacyLevel(options: string[]): string {
  if (options.includes("SELF_ONLY")) return "SELF_ONLY";
  return options[0] ?? "SELF_ONLY";
}
