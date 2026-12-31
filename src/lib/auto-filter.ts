/**
 * Auto-apply filters (owner 2026-12-31): changing any filter applies
 * immediately — no «تطبيق» button anywhere. Selects/checkboxes apply on
 * change, search text debounced. URL params are the single state, so
 * counts/list refresh from the server and links stay shareable.
 */
export const SEARCH_DEBOUNCE_MS = 400;

/** Pagination params reset whenever a filter changes. */
const PAGE_PARAMS = new Set(["page", "leadsPage", "opsPage"]);

export function filterParamsFromEntries(entries: Iterable<[string, string]>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, raw] of entries) {
    if (PAGE_PARAMS.has(key)) continue;
    const value = raw.trim();
    if (value) params.set(key, value);
  }
  return params;
}
