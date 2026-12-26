export type ActivityImage = { url: string; caption: string; uses: number };
/** Distinct activity images actually used in drafts/sends, most used first.
 *  The agent picks from this approved set; a new activity needs a new image
 *  shown to the owner before first use (never force-fit another activity). */
export function collectActivityImages(rows: { media: unknown }[]): ActivityImage[] {
  const byUrl = new Map<string, ActivityImage>();
  for (const row of rows) {
    if (!Array.isArray(row.media)) continue;
    for (const m of row.media as any[]) {
      if (!m || m.type !== "image" || typeof m.url !== "string" || !m.url) continue;
      const cur = byUrl.get(m.url);
      if (cur) cur.uses += 1;
      else byUrl.set(m.url, { url: m.url, caption: String(m.caption ?? "صورة نشاط"), uses: 1 });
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
