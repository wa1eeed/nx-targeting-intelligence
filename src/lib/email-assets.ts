export type MediaItem = { type: "image" | "video"; url: string; caption?: string };
export type AttachmentItem = { filename: string; url: string };

/** Merge two media lists, de-duplicating by URL (first wins). */
export function mergeMedia(a: unknown, b: unknown): MediaItem[] {
  const list = [
    ...(Array.isArray(a) ? (a as MediaItem[]) : []),
    ...(Array.isArray(b) ? (b as MediaItem[]) : []),
  ].filter((m) => m && m.url);
  const seen = new Set<string>();
  return list.filter((m) => (seen.has(m.url) ? false : (seen.add(m.url), true)));
}

/** Merge two attachment lists, de-duplicating by URL (first wins). */
export function mergeAttachments(a: unknown, b: unknown): AttachmentItem[] {
  const list = [
    ...(Array.isArray(a) ? (a as AttachmentItem[]) : []),
    ...(Array.isArray(b) ? (b as AttachmentItem[]) : []),
  ].filter((x) => x && x.url && x.filename);
  const seen = new Set<string>();
  return list.filter((x) => (seen.has(x.url) ? false : (seen.add(x.url), true)));
}

/**
 * The media + attachments a message will ACTUALLY send with. Attachments
 * merge with the campaign defaults (brochure/catalogue) unless opted out.
 * MEDIA IS REPLACE, NOT MERGE (owner 2026-12-27): a message carrying its own
 * activity image must not also carry the campaign's old default banner —
 * approved contractor mail showed the old banner beside/under the generated
 * activity image, and drafts created without media inherited the banner
 * alone. Own media wins outright; campaign default media is only the
 * fallback for a message with no media of its own. Use for previews AND
 * send/test so every surface shows exactly what the recipient receives.
 */
export function effectiveEmailAssets(message: {
  media?: unknown;
  attachments?: unknown;
  inheritCampaignAssets?: boolean | null;
  campaign?: { defaultMedia?: unknown; defaultAttachments?: unknown } | null;
}): { media: MediaItem[]; attachments: AttachmentItem[] } {
  const inherit = message.inheritCampaignAssets !== false && !!message.campaign;
  const ownMedia = mergeMedia(message.media, []);
  return {
    media: ownMedia.length ? ownMedia : mergeMedia([], inherit ? message.campaign!.defaultMedia : []),
    attachments: mergeAttachments(message.attachments, inherit ? message.campaign!.defaultAttachments : []),
  };
}

