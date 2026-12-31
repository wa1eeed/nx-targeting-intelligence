// Company next-step strip (pure, tested): ONE clear situation in plain
// Saudi human language — وش الوضع الحين / وش تسوي / متى — derived from the
// company's actual state. Used when no opportunity journey step exists, or
// the company is blocked (archived / outreach stopped). Owner 2026-12-31:
// non-human wording and label stuffing («الموعد/الشرط/التهدئة») are banned.

export type CompanyNextStep = {
  kind: "archived" | "stopped" | "add-email" | "reply" | "followup" | "draft" | "opportunity" | "qualify";
  /** وش الوضع الحين — one plain line. */
  title: string;
  /** وش صار بالضبط، بجملة بشرية. */
  detail: string;
  /** وش تسوي أنت الحين (أو «ما عليك شيء» صراحة). */
  action: string;
  /** متى — timing in words. */
  timing: string;
  tone: "warning" | "danger" | "primary" | "success";
};

export function companyNextStep(c: {
  archived?: boolean;
  outreachStoppedAt?: Date | string | null;
  hasEmail: boolean;
  hasWhatsapp?: boolean;
  opportunities: { status: string; nextAction?: string | null; followupAt?: Date | string | null }[];
  now?: Date;
}): CompanyNextStep {
  if (c.archived) {
    return {
      kind: "archived", tone: "warning",
      title: "العميل المحتمل مؤرشف",
      detail: "هو برا الاستهداف الحين، وما بتطلع له أي رسالة.",
      action: "لا تراسله. إذا تبغى ترجع تستهدفه، استعده من الأرشيف أول.",
      timing: "مؤرشفة الحين",
    };
  }
  if (c.outreachStoppedAt) {
    return {
      kind: "stopped", tone: "danger",
      title: "التواصل موقوف مع هالعميل المحتمل",
      detail: "أنت وقفت التواصل معهم، فما بتطلع لهم أي رسالة.",
      action: "لا تراسلهم. إذا تبغى ترجع تتواصل، شغّل التواصل من زر الإيقاف تحت أول.",
      timing: "موقوف الحين، وبيبقى موقوف لين ترجعه بنفسك",
    };
  }
  const now = c.now ?? new Date();
  const replied = c.opportunities.find((o) => ["Replied", "Meeting", "Quote"].includes(o.status));
  if (replied) {
    return {
      kind: "reply", tone: "success",
      title: replied.status === "Meeting" ? "عندك اجتماع مع العميل المحتمل" : "العميل المحتمل رد وتقدمت الفرصة",
      detail: replied.nextAction || "المتابعات التلقائية واقفة، والكلام صار بينك وبينهم مباشرة.",
      action: "تابعهم بنفسك وكمل معهم لين تقفل الفرصة.",
      timing: "الحين",
    };
  }
  const due = c.opportunities.find((o) => o.followupAt && new Date(o.followupAt).getTime() <= now.getTime() && !["Won", "Lost"].includes(o.status));
  if (due) {
    return {
      kind: "followup", tone: "primary",
      title: "جاء موعد متابعتك معهم",
      detail: due.nextAction || "عندك موعد متابعة مسجل على فرصة مفتوحة وفات وقته.",
      action: "تابعهم بنفسك الحين، أو أجل الموعد إذا تغيرت خطتك.",
      timing: "الموعد فات",
    };
  }
  if (!c.hasEmail) {
    return {
      kind: "add-email", tone: "warning",
      title: "ما عندنا بريد للعميل المحتمل",
      detail: c.hasWhatsapp
        ? "بدون بريد صحيح ما نقدر نراسلهم بالبريد، والمتاح الحين واتساب بس."
        : "ما عندنا بريد ولا واتساب صحيح لهم، فما نقدر نتواصل معهم الحين.",
      action: "أضف بريد العميل المحتمل الصحيح في بياناته، وبعدها نقدر نراسله.",
      timing: "قبل أي مراسلة",
    };
  }
  const open = c.opportunities.find((o) => ["Qualified", "Contacted", "New"].includes(o.status));
  if (open && open.status === "Contacted") {
    return {
      kind: "followup", tone: "primary",
      title: "ننتظر رد العميل المحتمل",
      detail: open.nextAction || "انرسلت لهم رسالة وما جاء رد للحين.",
      action: "لا ترسل لهم شي جديد الحين. إذا ردوا بيوصلك الرد في ردود العملاء.",
      timing: "ننتظر الرد",
    };
  }
  if (open) {
    return {
      kind: "draft", tone: "primary",
      title: "لسا ما راسلنا العميل المحتمل",
      detail: open.nextAction || "الفرصة جاهزة، بس ما فيه رسالة مكتوبة لها للحين.",
      action: "جهز أول رسالة وراجعها قبل ما تطلع.",
      timing: "الحين",
    };
  }
  if (c.opportunities.length === 0) {
    return {
      kind: "opportunity", tone: "primary",
      title: "ما فيه فرصة مسجلة على العميل المحتمل",
      detail: "العميل المحتمل موجود عندنا، بس ما حددنا وش نبيع له أو ليش نراسله.",
      action: "أنشئ فرصة وحدد احتياجهم قبل أي مراسلة.",
      timing: "الحين",
    };
  }
  return {
    kind: "qualify", tone: "primary",
    title: "كل فرص العميل المحتمل منتهية أو موقوفة",
    detail: "ما فيه فرصة مفتوحة نشتغل عليها الحين.",
    action: "قرر: ترجع تستهدفه بفرصة جديدة، أو تأرشف العميل المحتمل.",
    timing: "الحين",
  };
}
