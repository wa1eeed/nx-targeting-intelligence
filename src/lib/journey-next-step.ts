// Journey next-step clarity (pure, tested): for one opportunity, ONE next
// step with WHEN it happens (due) and the CONDITION that triggers/blocks it —
// derived from the actual emails + scheduled journey actions, not a generic
// status label. Company page picks the most urgent opportunity's step;
// opportunity page shows its own. Nothing here sends or mutates anything.

import { holdReasonAr, isHeld, JOURNEY_STOPPED_HOLD_REASONS } from "./services/campaign-gates";

export type JourneyEmailLike = {
  status: string;
  direction?: string | null;
  contentGenerated?: boolean | null;
  sendHoldReason?: string | null;
  holdUntil?: Date | string | null;
  subject?: string | null;
};

export type JourneyScheduledLike = {
  dueAt: Date | string;
  subject?: string | null;
  stepName?: string | null;
  action?: string | null; // auto_send | queue
  held?: boolean | null;
  heldReason?: string | null;
  triggeredBy?: string | null;
};

export type JourneyNextStep = {
  kind:
    | "stopped" | "replied" | "awaiting-approval" | "ungenerated" | "approved-ready"
    | "scheduled" | "held" | "frozen" | "followup" | "awaiting-reply" | "create-draft" | "closed" | "review";
  /** The next step itself, one line. */
  title: string;
  detail: string;
  /** When it happens / is due (Arabic, no raw codes). */
  whenLabel: string;
  /** Exact due moment when one exists (UI formats it), else null. */
  dueAt: string | null;
  /** Condition that triggers it or blocks it. */
  conditionLabel: string;
  tone: "warning" | "danger" | "primary" | "success";
  /** Lower = more urgent; company page sorts opportunities by this. */
  rank: number;
};

const TRIGGER_AR: Record<string, string> = {
  opened: "فُتحت الرسالة السابقة",
  clicked: "نُقر رابط في الرسالة السابقة",
  no_open: "لم تُفتح الرسالة السابقة",
  no_reply: "لم يصل رد على الرسالة السابقة",
};

export function opportunityJourneyNextStep(input: {
  status: string;
  nextAction?: string | null;
  followupAt?: Date | string | null;
  outreachStoppedAt?: Date | string | null;
  outreachStoppedReason?: string | null;
  /** Campaign paused/stopped or sending switched off: everything frozen. */
  campaignFrozen?: boolean;
  emails?: JourneyEmailLike[];
  scheduled?: JourneyScheduledLike[];
  now?: Date;
}): JourneyNextStep {
  const now = input.now ?? new Date();
  const emails = (input.emails ?? []).filter((e) => e.direction !== "Inbound");
  const inbound = (input.emails ?? []).some((e) => e.direction === "Inbound");
  const scheduled = [...(input.scheduled ?? [])].sort(
    (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
  );
  const iso = (d: Date | string) => new Date(d).toISOString();
  // Same hold set as the queue lane (deferred counts even past its date,
  // until the owner releases it) — a held draft is never «awaiting approval».
  const heldLike = (e: JourneyEmailLike) =>
    isHeld(e as any, now) ||
    ["closing_held", "human_review_overdue", "deferred_by_owner", ...JOURNEY_STOPPED_HOLD_REASONS].includes(e.sendHoldReason ?? "");

  if (input.outreachStoppedAt) {
    return {
      kind: "stopped", rank: 0, tone: "danger",
      title: "التواصل موقوف — لا خطوة تالية",
      detail: input.outreachStoppedReason || "أُوقف التواصل مع هذه الفرصة/الشركة.",
      whenLabel: "موقوف الآن", dueAt: null,
      conditionLabel: "لن تخرج أي رسالة حتى تستأنف التواصل بنفسك",
    };
  }
  if (input.status === "Won" || input.status === "Lost") {
    return {
      kind: "closed", rank: 11, tone: "primary",
      title: input.status === "Won" ? "الفرصة رابحة — المسار منتهٍ" : "الفرصة خاسرة — المسار منتهٍ",
      detail: "لا رسائل تلقائية أخرى لهذه الفرصة.",
      whenLabel: "خلصت", dueAt: null,
      conditionLabel: "إعادة الاستهداف قرار يدوي منك",
    };
  }
  if (inbound || ["Replied", "Meeting", "Quote"].includes(input.status)) {
    return {
      kind: "replied", rank: 1, tone: "success",
      title: "ردّ العميل — تابع بنفسك",
      detail: input.nextAction || "المتابعات التلقائية توقفت بعد الرد. الخطوة: ردّ بشري وإغلاق.",
      whenLabel: "الآن", dueAt: null,
      conditionLabel: "الكرة في ملعبك؛ لا إرسال تلقائي بعد الرد",
    };
  }
  if (input.campaignFrozen) {
    return {
      kind: "frozen", rank: 10, tone: "warning",
      title: "الحملة موقوفة — كل شيء مجمّد",
      detail: "المسودات والخطوات المجدولة لهذه الفرصة مجمّدة بلا موعد إرسال، ولا اعتماد ولا إرسال حتى تستأنف الحملة.",
      whenLabel: "واقفة لين تشغل الحملة", dueAt: null,
      conditionLabel: "عند الاستئناف تُعاد الجدولة من لحظة الاستئناف، لا من المواعيد القديمة",
    };
  }
  if (input.status === "OnHold") {
    return {
      kind: "stopped", rank: 2, tone: "warning",
      title: "الفرصة معلّقة — متابعتها متوقفة",
      detail: input.nextAction || "ألغِ التعليق لترجع للمتابعة.",
      whenLabel: "معلّقة الآن",
      dueAt: input.followupAt ? iso(input.followupAt) : null,
      conditionLabel: "لا خطوة تالية حتى تلغي التعليق",
    };
  }

  // A generated, non-held draft waiting on the owner beats everything timed:
  // it is the only step that needs a decision right now.
  const awaiting = emails.find(
    (e) => e.status === "Draft" && e.contentGenerated && !heldLike(e),
  );
  if (awaiting) {
    return {
      kind: "awaiting-approval", rank: 2, tone: "primary",
      title: "مسودة جاهزة تنتظر اعتمادك",
      detail: awaiting.subject ? `«${awaiting.subject}» — اعتمِدها أو عدّلها أو ارفضها من الطابور.` : "اعتمِدها أو عدّلها أو ارفضها من الطابور.",
      whenLabel: "الآن — قرارك", dueAt: null,
      conditionLabel: "بعد اعتمادك ترسل آلياً في نافذة الإرسال وضمن الحد اليومي",
    };
  }
  const ungenerated = emails.find(
    (e) => ["Draft", "Approved"].includes(e.status) && !e.contentGenerated && !heldLike(e),
  );
  if (ungenerated) {
    return {
      kind: "ungenerated", rank: 3, tone: "warning",
      title: "مسودة ناقصها محتوى",
      detail: ungenerated.subject ? `«${ungenerated.subject}» قالب مؤقت — لا تُعتمد ولا تُرسل.` : "قالب مؤقت — لا يُعتمد ولا يُرسل.",
      whenLabel: "قبل أي اعتماد", dueAt: null,
      conditionLabel: "توليد المحتوى الحقيقي أولاً، ثم اعتمادك",
    };
  }
  const approved = emails.find(
    (e) => e.status === "Approved" && e.contentGenerated && !heldLike(e),
  );
  if (approved) {
    return {
      kind: "approved-ready", rank: 4, tone: "success",
      title: "معتمدة — ترسل آلياً",
      detail: approved.subject ? `«${approved.subject}» جاهزة، لا إجراء منك.` : "جاهزة، لا إجراء منك.",
      whenLabel: "أقرب نافذة إرسال", dueAt: null,
      conditionLabel: "داخل أيام/نافذة الإرسال وضمن الحد اليومي والتباعد والتهدئة",
    };
  }
  const next = scheduled[0];
  if (next) {
    const due = new Date(next.dueAt);
    const overdue = due.getTime() <= now.getTime();
    const trigger = next.triggeredBy ? TRIGGER_AR[next.triggeredBy] : null;
    return {
      kind: "scheduled", rank: 5, tone: next.held ? "warning" : "primary",
      title: next.action === "queue"
        ? `خطوة قادمة للمراجعة: ${next.stepName || next.subject || "متابعة"}`
        : `رسالة مجدولة قادمة: ${next.subject || next.stepName || "متابعة"}`,
      detail: next.action === "queue"
        ? "عند موعدها تتحول لمسودة تنتظر قرارك، لا ترسل وحدها."
        : "يخرجها المحرك وحده في موعدها إن بقيت الشروط قائمة.",
      whenLabel: overdue ? "مستحقة — تنتظر نافذة الإرسال" : "في موعدها المجدول",
      dueAt: iso(due),
      conditionLabel: next.held
        ? next.heldReason || "محتجزة بسبب إيقاف الحملة حتى تستأنفها"
        : trigger
          ? `شرطها: ${trigger}، وبشرط ألا يرد العميل قبلها`
          : "بشرط ألا يرد العميل قبلها، وداخل نافذة الإرسال والحد اليومي",
    };
  }
  const held = emails.find((e) => ["Draft", "Approved"].includes(e.status) && heldLike(e));
  if (held) {
    return {
      kind: "held", rank: 6, tone: "warning",
      title: held.sendHoldReason === "closing_held" ? "رسالة أخيرة تنتظر موعدها" : "رسالة واقفة لين يجي موعدها",
      detail: held.subject ? `«${held.subject}» — ${holdReasonAr(held.sendHoldReason)}.` : holdReasonAr(held.sendHoldReason),
      whenLabel: held.holdUntil && new Date(held.holdUntil) > now ? "عند انتهاء الحجز" : "تحتاج قرار تحرير منك",
      dueAt: held.holdUntil ? iso(held.holdUntil) : null,
      conditionLabel: held.sendHoldReason === "closing_held" ? "بتطلع لحالها في وقتها إذا العميل ما رد وما ارتدت رسالته وما ألغى الاشتراك" : "ما تنعتمد وهي واقفة. إذا تبغى تقدمها، فك إيقافها من الرسائل",
    };
  }
  if (input.followupAt) {
    const due = new Date(input.followupAt);
    const overdue = due.getTime() <= now.getTime();
    return {
      kind: "followup", rank: overdue ? 7 : 8, tone: overdue ? "warning" : "primary",
      title: overdue ? "متابعة مستحقة الآن" : "متابعة مجدولة",
      detail: input.nextAction || "موعد متابعة هذه الفرصة.",
      whenLabel: overdue ? "مستحقة الآن" : "في موعد المتابعة",
      dueAt: iso(due),
      conditionLabel: "متابعة بشرية ما لم يرد العميل قبلها",
    };
  }
  const sent = emails.some((e) => ["Sent", "Delivered", "Opened", "Clicked", "Queued"].includes(e.status));
  if (sent || input.status === "Contacted") {
    return {
      kind: "awaiting-reply", rank: 9, tone: "primary",
      title: "بانتظار الرد",
      detail: input.nextAction || "أُرسل لها ولا خطوة مجدولة بعد — راقب الرد، ولا ترسل من جديد قبل التهدئة.",
      whenLabel: "عند وصول الرد", dueAt: null,
      conditionLabel: "رد العميل يوقف أي متابعة تلقائية ويحوّلها لمتابعة بشرية",
    };
  }
  if (["Qualified", "New"].includes(input.status)) {
    return {
      kind: "create-draft", rank: 10, tone: "primary",
      title: "جهّز أول مراسلة",
      detail: input.nextAction || "فرصة مؤهلة بلا مسودة بعد — أنشئ مسودة وراجِعها قبل الإرسال.",
      whenLabel: "الآن", dueAt: null,
      conditionLabel: "مسودة مولّدة المحتوى ثم اعتمادك قبل أي إرسال",
    };
  }
  return {
    kind: "review", rank: 10, tone: "primary",
    title: "راجِع حالة الفرصة",
    detail: input.nextAction || "حدّد الخطوة التالية لهذه الفرصة.",
    whenLabel: "الآن", dueAt: null,
    conditionLabel: "قرارك يحدد الخطوة التالية",
  };
}

/** Most urgent step across a company's opportunities (rank, then earliest due). */
export function mostUrgentJourneyStep(steps: JourneyNextStep[]): JourneyNextStep | null {
  if (!steps.length) return null;
  return [...steps].sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    const da = a.dueAt ? new Date(a.dueAt).getTime() : Number.POSITIVE_INFINITY;
    const db = b.dueAt ? new Date(b.dueAt).getTime() : Number.POSITIVE_INFINITY;
    return da - db;
  })[0];
}
