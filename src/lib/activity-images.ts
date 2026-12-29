export type ActivityImage = {
  url: string; caption: string;
  /** Total rows carrying the image (drafts + dispatched). */
  uses: number;
  /** Rows that actually went to the provider (sentAt set / dispatched status). */
  sentUses: number;
  /** Rows still drafts/approved — never sent. */
  draftUses: number;
};
const DISPATCHED = new Set(["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"]);
/** Distinct activity images actually used in drafts/sends, most used first.
 *  Usage is NOT approval (live audit 2026-12-29: 9 candidates, 294 uses,
 *  0 approved — the images really were sent before any registry existed).
 *  sentUses/draftUses keep that honest: a candidate with sentUses>0 was
 *  already sent to customers unapproved and needs owner approval before
 *  REUSE; it is never silently promoted. A new activity needs a new image
 *  shown to the owner before first use (never force-fit another activity). */
export function collectActivityImages(
  rows: { media: unknown; status?: string | null; sentAt?: Date | string | null }[],
): ActivityImage[] {
  const byUrl = new Map<string, ActivityImage>();
  for (const row of rows) {
    if (!Array.isArray(row.media)) continue;
    const dispatched = Boolean(row.sentAt) || DISPATCHED.has(String(row.status ?? ""));
    for (const m of row.media as any[]) {
      if (!m || m.type !== "image" || typeof m.url !== "string" || !m.url) continue;
      let cur = byUrl.get(m.url);
      if (!cur) {
        cur = { url: m.url, caption: String(m.caption ?? "صورة نشاط"), uses: 0, sentUses: 0, draftUses: 0 };
        byUrl.set(m.url, cur);
      }
      cur.uses += 1;
      if (dispatched) cur.sentUses += 1;
      else cur.draftUses += 1;
    }
  }
  return [...byUrl.values()].sort((a, b) => b.uses - a.uses);
}

export type ApprovedActivityImage = {
  url: string; caption: string; activity: string;
  approvedAt: string; approvedBy: string;
};

/** Parse the owner-approved registry (stored in mcpSettings). Only https
 *  URLs with an activity tag survive — an untagged image is not approved
 *  for any activity, however often it was used before. */
export function parseActivityImageRegistry(raw: unknown): ApprovedActivityImage[] {
  if (!Array.isArray(raw)) return [];
  const out: ApprovedActivityImage[] = [];
  const seen = new Set<string>();
  for (const r of raw as any[]) {
    const url = String(r?.url ?? "");
    const activity = String(r?.activity ?? "").trim();
    if (!url.startsWith("https://") || !activity || seen.has(url)) continue;
    seen.add(url);
    out.push({
      url, activity,
      caption: String(r?.caption ?? "صورة نشاط"),
      approvedAt: String(r?.approvedAt ?? ""),
      approvedBy: String(r?.approvedBy ?? "owner"),
    });
  }
  return out;
}

export function approveActivityImage(
  registry: ApprovedActivityImage[],
  input: { url: string; caption?: string; activity: string; approvedBy: string; now?: Date },
): ApprovedActivityImage[] {
  const url = input.url.trim();
  const activity = input.activity.trim();
  if (!url.startsWith("https://") || !activity) return registry;
  const entry: ApprovedActivityImage = {
    url, activity,
    caption: (input.caption ?? "صورة نشاط").trim() || "صورة نشاط",
    approvedAt: (input.now ?? new Date()).toISOString(),
    approvedBy: input.approvedBy,
  };
  return [entry, ...registry.filter((r) => r.url !== url)];
}

export function removeActivityImage(registry: ApprovedActivityImage[], url: string): ApprovedActivityImage[] {
  return registry.filter((r) => r.url !== url);
}
