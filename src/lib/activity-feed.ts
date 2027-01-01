export type Op = { id: string; tool: string; summary: string; status: string; createdAt: Date | string };
export type ActivityEntry = { key: string; label: string; detail: string; count: number; errors: number; latestAt: Date | string };

const CATEGORY: [RegExp, string][] = [
  [/auto_send|bulk_send|send_gate/, "رسائل أُرسلت"],
  [/approve_email/, "رسائل اعتُمدت"],
  [/webhook\.resend/, "أحداث توصيل وصلت"],
  [/inbox|reply/, "ردود عولجت"],
  [/task|queue/, "مهام نُفذت"],
  [/campaign|journey\.save|dispatcher/, "حملات ومسارات حُدّثت"],
  [/company|targeting|research/, "عملاء محتملون حُدّثوا"],
  [/template\.generate/, "قوالب متابعة وُلّدت"],
  [/landing|public\./, "صفحات هبوط وطلبات واردة"],
  [/whatsapp/, "واتساب"],
  [/connector/, "روابط خارجية"],
];
export const isHeartbeat = (op: Op) => op.tool === "scheduler.heartbeat" || op.summary.includes("نبضة المجدول");
const clean = (s: string) => s.replace(/\b[a-z0-9]{20,}\b/gi, "").replace(/\s{2,}/g, " ").trim();

export function groupActivity(ops: Op[]): { entries: ActivityEntry[]; heartbeat: { count: number; latestAt: Date | string } | null } {
  const beats = ops.filter(isHeartbeat);
  const map = new Map<string, ActivityEntry>();
  for (const op of ops) {
    if (isHeartbeat(op)) continue;
    const label = CATEGORY.find(([re]) => re.test(op.tool))?.[1] ?? clean(op.summary) ?? op.tool;
    const key = label;
    const e = map.get(key) ?? { key, label, detail: clean(op.summary), count: 0, errors: 0, latestAt: op.createdAt };
    e.count++; if (op.status !== "ok") e.errors++;
    if (new Date(op.createdAt) > new Date(e.latestAt)) { e.latestAt = op.createdAt; e.detail = clean(op.summary); }
    map.set(key, e);
  }
  return {
    entries: [...map.values()].sort((a, b) => +new Date(b.latestAt) - +new Date(a.latestAt)),
    heartbeat: beats.length ? { count: beats.length, latestAt: beats.reduce((a, b) => +new Date(a.createdAt) > +new Date(b.createdAt) ? a : b).createdAt } : null,
  };
}
