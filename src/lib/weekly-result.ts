/** Weekly result window: last 7 days, pure helpers for the dashboard card. */
export function weeklyWindow(now = new Date()) {
  return { from: new Date(now.getTime() - 7 * 86400000), to: now };
}
export function ratePct(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}
