/**
 * Home = decision summaries first (owner 2027-01-01): خلاصات سريعة لكل
 * ما يحتاج اعتمادنا، then campaign/sending truth and honest KPIs.
 * Pure shaping here so the ordering/total rules are testable; every count
 * itself comes from the one existing definition (nav badges, task lanes,
 * queue lanes, bounce guard, campaign KPIs) — home invents no counter.
 */
export type HomeDecisionKey =
  | "replies" | "instructions" | "messages" | "tasksFailed" | "tasksPending" | "followups";

export type HomeDecision = {
  key: HomeDecisionKey;
  count: number;
  label: string;
  hint: string;
  href: string;
  urgent: boolean;
};

export function buildHomeDecisions(input: {
  openReplies: number;
  pendingInstructions: number;
  messagesNeedingDecision: number;
  tasksFailed: number;
  tasksPending: number;
  followupsDue: number;
}): HomeDecision[] {
  const all: HomeDecision[] = [
    { key: "replies", count: input.openReplies, label: "رد عميل مفتوح ينتظر معالجتك", hint: "الأقدم أولاً في ردود العملاء", href: "/inbox?state=open", urgent: true },
    { key: "instructions", count: input.pendingInstructions, label: "تعليمة واردة تنتظر اعتمادك", hint: "معالج التطوير الذكي اقترحها، ولا تمشي إلا بقرارك", href: "/instructions", urgent: false },
    { key: "messages", count: input.messagesNeedingDecision, label: "رسالة تحتاج قرارك", hint: "اعتمادك أنت أو موقوفة تنتظر تحريرك — رسائل الذكاء الآلي ما تنحسب", href: "/messages?tab=decision&campaignId=__all__", urgent: false },
    { key: "tasksFailed", count: input.tasksFailed, label: "مهمة فشلت وتحتاجك", hint: "شوف سبب الفشل وقرر إعادة أو إلغاء", href: "/tasks?lane=failed", urgent: true },
    { key: "tasksPending", count: input.tasksPending, label: "مهمة معلقة", hint: "بانتظار التنفيذ في قائمة المهام", href: "/tasks?lane=pending", urgent: false },
    { key: "followups", count: input.followupsDue, label: "متابعة جاء وقتها", hint: "فرص مستحقة المتابعة الحين", href: "/followups", urgent: false },
  ];
  // Zero-count decisions stay visible as muted summaries (owner: خلاصات
  // سريعة لكل ما يحتاج اعتمادنا) so «صفر» is seen, not guessed; urgent
  // non-zero first, then the rest in decision order.
  return [...all].sort((a, b) =>
    Number(b.urgent && b.count > 0) - Number(a.urgent && a.count > 0));
}

export function homeDecisionTotal(decisions: HomeDecision[]): number {
  return decisions.reduce((s, d) => s + Math.max(0, d.count), 0);
}

export type CampaignStateLabel = { label: string; tone: "ok" | "warn" | "idle" };
export function campaignStateLabel(c: { status: string; sendingPaused: boolean }): CampaignStateLabel {
  if (c.status === "Active" && !c.sendingPaused) return { label: "نشطة وترسل", tone: "ok" };
  if (c.status === "Active" && c.sendingPaused) return { label: "نشطة لكن الإرسال موقف", tone: "warn" };
  if (c.status === "Paused") return { label: "موقوفة", tone: "warn" };
  if (c.status === "Archived") return { label: "مؤرشفة", tone: "idle" };
  return { label: "مسودة ما انطلقت", tone: "idle" };
}
