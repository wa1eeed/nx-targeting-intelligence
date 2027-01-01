// Journey next-step clarity (pure, tested): for one opportunity, ONE clear
// situation in plain Saudi human language — وش الوضع الحين / وش تسوي / متى —
// derived from the actual emails + scheduled journey actions, not a generic
// status label or internal jargon (owner 2026-12-31: «الخطوة التالية:
// بانتظار الرد… الموعد/الشرط» was non-human). Company page picks the most
// urgent opportunity's step; opportunity page shows its own. Nothing here
// sends or mutates anything.

import { holdReasonAr, isHeld, JOURNEY_STOPPED_HOLD_REASONS } from "./services/campaign-gates";
import { isHumanReplyEmail } from "./reply-classify";

export type JourneyEmailLike = {
  status: string;
  direction?: string | null;
  contentGenerated?: boolean | null;
  sendHoldReason?: string | null;
  holdUntil?: Date | string | null;
  subject?: string | null;
  sentAt?: Date | string | null;
  createdAt?: Date | string | null;
  journeyStepId?: string | null;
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
    | "stopped" | "replied" | "meeting" | "bounced" | "suppressed"
    | "awaiting-approval" | "ungenerated" | "approved-ready"
    | "scheduled" | "held" | "frozen" | "followup" | "awaiting-reply"
    | "create-draft" | "closed" | "review";
  /** وش الوضع الحين — one plain line. */
  title: string;
  /** وش صار بالضبط، بجملة بشرية. */
  detail: string;
  /** وش تسوي أنت الحين (أو «ما عليك شيء» صراحة). */
  action: string;
  /** متى — timing in words; exact moment in dueAt when one exists. */
  timing: string;
  /** Exact due moment when one exists (UI formats it), else null. */
  dueAt: string | null;
  /** Last outbound message that actually went out (UI formats it). */
  lastSentAt: string | null;
  /** Back-compat aliases for older surfaces/tests. */
  whenLabel: string;
  conditionLabel: string;
  tone: "warning" | "danger" | "primary" | "success";
  /** Lower = more urgent; company page sorts opportunities by this. */
  rank: number;
};

const TRIGGER_AR: Record<string, string> = {
  opened: "لأنهم فتحوا الرسالة اللي قبلها",
  clicked: "لأنهم ضغطوا رابط في الرسالة اللي قبلها",
  no_open: "لأنهم ما فتحوا الرسالة اللي قبلها",
  no_reply: "لأنهم ما ردوا على الرسالة اللي قبلها",
};

// Holds that mean «لا تراسل هالعنوان» — a human decision about the address,
// never a scheduled send waiting for its date.
const ADDRESS_BLOCK_REASONS = [
  "suppressed", "suppressed_domain", "recipient_bounced_before",
  "recipient_complained_before", "domain_bounce_blocked", "domain_nxdomain",
  "invalid_email", "journey_stopped_bounced", "journey_stopped_complained",
  "journey_stopped_unsubscribed", "journey_stopped_suppressed",
];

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
  const inbound = (input.emails ?? []).some((e) => isHumanReplyEmail(e as any));
  const scheduled = [...(input.scheduled ?? [])].sort(
    (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
  );
  const iso = (d: Date | string) => new Date(d).toISOString();
  const sentTimes = emails
    .filter((e) => ["Sent", "Delivered", "Opened", "Clicked"].includes(e.status) && e.sentAt)
    .map((e) => new Date(e.sentAt as string).getTime())
    .filter(Number.isFinite);
  const lastSentAt = sentTimes.length ? new Date(Math.max(...sentTimes)).toISOString() : null;
  const lastSentLine = lastSentAt ? "آخر رسالة طلعت لهم موضحة تحت." : null;
  // Same hold set as the queue lane (deferred counts even past its date,
  // until the owner releases it) — a held draft is never «awaiting approval».
  const heldLike = (e: JourneyEmailLike) =>
    isHeld(e as any, now) ||
    ["closing_held", "human_review_overdue", "deferred_by_owner", ...JOURNEY_STOPPED_HOLD_REASONS].includes(e.sendHoldReason ?? "");

  const step = (s: Omit<JourneyNextStep, "whenLabel" | "conditionLabel" | "lastSentAt">): JourneyNextStep => ({
    ...s, lastSentAt, whenLabel: s.timing, conditionLabel: s.action,
  });

  if (input.outreachStoppedAt) {
    return step({
      kind: "stopped", rank: 0, tone: "danger",
      title: "التواصل موقوف مع هالعميل المحتمل",
      detail: input.outreachStoppedReason || "أنت وقفت التواصل معهم، فما بتطلع لهم أي رسالة.",
      action: "لا تراسلهم. إذا تبغى ترجع تتواصل، شغّل التواصل من زر الإيقاف تحت أول.",
      timing: "موقوف الحين، وبيبقى موقوف لين ترجعه بنفسك",
      dueAt: null,
    });
  }
  if (input.status === "Won" || input.status === "Lost") {
    return step({
      kind: "closed", rank: 11, tone: "primary",
      title: input.status === "Won" ? "الفرصة انقفلت بفوز" : "الفرصة انقفلت بدون فوز",
      detail: "خلصت المتابعة هنا، وما فيه رسائل تلقائية بعدها.",
      action: "ما عليك شيء. إذا تبغى ترجع تستهدفهم بعدين، هذا قرارك أنت.",
      timing: "منتهية",
      dueAt: null,
    });
  }
  if (input.status === "Meeting" || input.status === "Quote") {
    return step({
      kind: "meeting", rank: 1, tone: "success",
      title: input.status === "Meeting" ? "عندك اجتماع مع العميل المحتمل" : "العميل المحتمل عنده عرض منك",
      detail: input.nextAction || "المتابعات التلقائية واقفة، والكلام صار بينك وبينهم مباشرة.",
      action: "تابعهم بنفسك وجهز للخطوة الجاية معهم.",
      timing: input.followupAt ? "موعد المتابعة موضح تحت" : "الحين، بدون موعد متابعة مسجل",
      dueAt: input.followupAt ? iso(input.followupAt) : null,
    });
  }
  if (inbound || input.status === "Replied") {
    return step({
      kind: "replied", rank: 1, tone: "success",
      title: "العميل المحتمل رد عليك",
      detail: input.nextAction || "أول ما ردوا وقفت المتابعات التلقائية، والرد عندك في ردود العملاء.",
      action: "رد عليهم بنفسك وكمل معهم، لا تعتمد على رسائل تلقائية بعد الرد.",
      timing: "الحين، كل ما رديت أسرع كان أفضل",
      dueAt: null,
    });
  }

  // Address-level block: latest message bounced/complained, or a held draft
  // stopped because the address is suppressed/bounced/unsubscribed.
  const byRecency = [...emails].sort((a, b) =>
    new Date(b.sentAt ?? b.createdAt ?? 0).getTime() - new Date(a.sentAt ?? a.createdAt ?? 0).getTime());
  const latest = byRecency.find((e) => ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained", "Failed"].includes(e.status));
  const addressHold = emails.find(
    (e) => ["Draft", "Approved"].includes(e.status) && ADDRESS_BLOCK_REASONS.includes(e.sendHoldReason ?? ""),
  );
  if ((latest && ["Bounced", "Complained"].includes(latest.status)) || addressHold) {
    const complained = latest?.status === "Complained" || /complained/.test(addressHold?.sendHoldReason ?? "");
    const unsubscribed = addressHold?.sendHoldReason === "journey_stopped_unsubscribed";
    return step({
      kind: complained || unsubscribed ? "suppressed" : "bounced", rank: 2, tone: "danger",
      title: unsubscribed
        ? "العميل المحتمل ألغى الاشتراك"
        : complained
          ? "العميل المحتمل اشتكى على الرسالة"
          : "رسالتنا ما وصلت، ارتدت",
      detail: unsubscribed
        ? "طلبوا ما عاد توصلهم رسائل، والعنوان صار في الممنوعين من المراسلة."
        : complained
          ? "العنوان صار في الممنوعين من المراسلة، والمتابعة وقفت من نفسها."
          : "البريد اللي راسلناه ما يستقبل، فالمتابعة وقفت والعنوان صار في الممنوعين من المراسلة.",
      action: "لا تراسل هالعنوان مرة ثانية. إذا عندهم بريد ثاني صحيح، حدثه في بيانات العميل المحتمل وراسل عليه.",
      timing: "واقفة الحين، وما بترجع لحالها",
      dueAt: null,
    });
  }

  if (input.campaignFrozen) {
    return step({
      kind: "frozen", rank: 10, tone: "warning",
      title: "الحملة موقوفة، وكل شي واقف معها",
      detail: "المسودات والمتابعات المجدولة لهذي الفرصة واقفة، وما لها موعد إرسال وهي موقوفة.",
      action: "ما عليك شيء الحين. إذا شغلت الحملة، بتتجدول المتابعات من وقت التشغيل.",
      timing: "واقفة لين تشغل الحملة",
      dueAt: null,
    });
  }
  if (input.status === "OnHold") {
    return step({
      kind: "stopped", rank: 2, tone: "warning",
      title: "الفرصة موقوفة بقرارك",
      detail: input.nextAction || "متابعتها واقفة، وما بتطلع لها رسائل وهي موقوفة.",
      action: "إذا تبغى ترجع تتابعها، الغي الإيقاف من نفس الصفحة.",
      timing: "موقوفة الحين",
      dueAt: input.followupAt ? iso(input.followupAt) : null,
    });
  }

  // A generated, non-held draft waiting on the owner beats everything timed:
  // it is the only step that needs a decision right now.
  const awaiting = emails.find(
    (e) => e.status === "Draft" && e.contentGenerated && !heldLike(e),
  );
  if (awaiting) {
    return step({
      kind: "awaiting-approval", rank: 2, tone: "primary",
      title: "فيه رسالة جاهزة تنتظر قرارك",
      detail: awaiting.subject ? `«${awaiting.subject}» مكتوبة وجاهزة، بس ما بتطلع لين تعتمدها.` : "الرسالة مكتوبة وجاهزة، بس ما بتطلع لين تعتمدها.",
      action: "افتح الرسائل واعتمدها أو عدلها أو ارفضها.",
      timing: "الحين، القرار عندك",
      dueAt: null,
    });
  }
  const ungenerated = emails.find(
    (e) => ["Draft", "Approved"].includes(e.status) && !e.contentGenerated && !heldLike(e),
  );
  if (ungenerated) {
    return step({
      kind: "ungenerated", rank: 3, tone: "warning",
      title: "الرسالة الجاية لسا ما انكتبت",
      detail: "الموجود الحين قالب مؤقت، والنظام بيكتب نصها الحقيقي لهالعميل المحتمل قبل موعدها.",
      action: "ما عليك شيء، ولا تعتمد القالب مثل ما هو.",
      timing: "تنكتب قبل موعد إرسالها",
      dueAt: null,
    });
  }
  const approved = emails.find(
    (e) => e.status === "Approved" && e.contentGenerated && !heldLike(e),
  );
  if (approved) {
    return step({
      kind: "approved-ready", rank: 4, tone: "success",
      title: "الرسالة معتمدة وبتطلع لحالها",
      detail: approved.subject ? `«${approved.subject}» جاهزة ومعتمدة.` : "الرسالة جاهزة ومعتمدة.",
      action: "ما عليك شيء، النظام بيرسلها في وقت الإرسال وضمن الحد اليومي.",
      timing: "في أقرب وقت إرسال",
      dueAt: null,
    });
  }
  const next = scheduled[0];
  if (next) {
    const due = new Date(next.dueAt);
    const overdue = due.getTime() <= now.getTime();
    const trigger = next.triggeredBy ? TRIGGER_AR[next.triggeredBy] : null;
    return step({
      kind: "scheduled", rank: 5, tone: next.held ? "warning" : "primary",
      title: next.action === "queue"
        ? "فيه متابعة بتجهز لك للمراجعة"
        : "فيه رسالة متابعة مجدولة",
      detail: [
        next.subject || next.stepName ? `«${next.subject || next.stepName}».` : null,
        trigger ? `تنرسل ${trigger}.` : null,
        lastSentLine,
      ].filter(Boolean).join(" "),
      action: next.held
        ? "ما عليك شيء الحين، هي واقفة لين تشغل الحملة."
        : next.action === "queue"
          ? "ما عليك شيء الحين، إذا جاء موعدها بتوصلك مسودة تراجعها قبل ما تطلع."
          : "ما عليك شيء، بتطلع لحالها في موعدها إذا ما ردوا قبلها.",
      timing: overdue ? "جاء موعدها، وتنتظر وقت الإرسال" : "موعدها موضح تحت",
      dueAt: iso(due),
    });
  }
  const held = emails.find((e) => ["Draft", "Approved"].includes(e.status) && heldLike(e));
  if (held) {
    const closing = held.sendHoldReason === "closing_held" || (held as any).journeyStepId?.endsWith?.("-final");
    const future = held.holdUntil && new Date(held.holdUntil) > now;
    return step({
      kind: "held", rank: 6, tone: "warning",
      title: closing ? "الرسالة الأخيرة تنتظر موعدها" : "فيه رسالة واقفة تنتظر",
      detail: `${held.subject ? `«${held.subject}» — ` : ""}${holdReasonAr(held.sendHoldReason)}.`,
      action: closing
        ? "ما عليك شيء، بتطلع لحالها في موعدها إذا ما ردوا وما ارتدت رسالتهم وما ألغوا الاشتراك."
        : future
          ? "ما عليك شيء الحين، بتتحرك إذا جاء موعدها."
          : "راجعها من الرسائل وقرر: تقدمها أو تتركها.",
      timing: future ? "موعدها موضح تحت" : "تحتاج قرارك الحين",
      dueAt: held.holdUntil ? iso(held.holdUntil) : null,
    });
  }
  if (input.followupAt) {
    const due = new Date(input.followupAt);
    const overdue = due.getTime() <= now.getTime();
    return step({
      kind: "followup", rank: overdue ? 7 : 8, tone: overdue ? "warning" : "primary",
      title: overdue ? "جاء موعد متابعتك معهم" : "عندك متابعة مجدولة معهم",
      detail: input.nextAction || "هذا موعد متابعة سجلته على الفرصة.",
      action: overdue ? "تابعهم بنفسك الحين، أو أجل الموعد إذا تغيرت خطتك." : "ما عليك شيء لين يجي الموعد.",
      timing: overdue ? "الموعد فات، وهو موضح تحت" : "الموعد موضح تحت",
      dueAt: iso(due),
    });
  }
  const sent = emails.some((e) => ["Sent", "Delivered", "Opened", "Clicked", "Queued"].includes(e.status));
  if (sent || input.status === "Contacted") {
    return step({
      kind: "awaiting-reply", rank: 9, tone: "primary",
      title: "ننتظر رد العميل المحتمل",
      detail: input.nextAction || "انرسلت لهم رسالة وما جاء رد للحين، وما فيه خطوة مجدولة بعدها.",
      action: "لا ترسل لهم شي جديد الحين. إذا ردوا بتوقف المتابعات التلقائية وبيوصلك الرد في ردود العملاء.",
      timing: lastSentAt ? "آخر رسالة طلعت لهم موضحة تحت، وما فيه خطوة مجدولة" : "ما فيه خطوة مجدولة",
      dueAt: null,
    });
  }
  if (["Qualified", "New"].includes(input.status)) {
    return step({
      kind: "create-draft", rank: 10, tone: "primary",
      title: "لسا ما راسلنا العميل المحتمل",
      detail: input.nextAction || "الفرصة جاهزة، بس ما فيه رسالة مكتوبة لها للحين.",
      action: "جهز أول رسالة وراجعها قبل ما تطلع.",
      timing: "الحين",
      dueAt: null,
    });
  }
  return step({
    kind: "review", rank: 10, tone: "primary",
    title: "راجع وضع الفرصة",
    detail: input.nextAction || "ما فيه خطوة واضحة مسجلة على الفرصة الحين.",
    action: "حدد وش الخطوة الجاية ومتى، عشان ما تضيع الفرصة.",
    timing: "الحين",
    dueAt: null,
  });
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
