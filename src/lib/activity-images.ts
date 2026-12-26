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
