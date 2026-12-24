// Wave 6 company next-step strip (pure, tested): ONE next action derived
// from the company's actual state, instead of duplicated WhatsApp/email
// buttons scattered over the profile.

export type CompanyNextStep = {
  kind: "archived" | "stopped" | "add-email" | "reply" | "followup" | "draft" | "opportunity" | "qualify";
  title: string;
  detail: string;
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
    return { kind: "archived", title: "الشركة مؤرشفة", detail: "لا تراسلها وهي مؤرشفة. استعدها أولاً إن رجعت للاستهداف.", tone: "warning" };
  }
  if (c.outreachStoppedAt) {
    return { kind: "stopped", title: "التواصل موقوف مع هذه الشركة", detail: "الإرسال محجوب على مستوى الشركة. راجِع سبب الإيقاف قبل أي مراسلة.", tone: "danger" };
  }
  const now = c.now ?? new Date();
  const replied = c.opportunities.find((o) => ["Replied", "Meeting", "Quote"].includes(o.status));
  if (replied) {
    return { kind: "reply", title: "فيه رد/تقدم — تابع الفرصة", detail: replied.nextAction || "الفرصة تقدّمت (رد/اجتماع/عرض). الخطوة: متابعة بشرية وإغلاق.", tone: "success" };
  }
  const due = c.opportunities.find((o) => o.followupAt && new Date(o.followupAt).getTime() <= now.getTime() && !["Won", "Lost"].includes(o.status));
  if (due) {
    return { kind: "followup", title: "متابعة مستحقة الآن", detail: due.nextAction || "وصل موعد متابعة فرصة مفتوحة.", tone: "primary" };
  }
  if (!c.hasEmail) {
    return { kind: "add-email", title: "أضف بريداً للشركة", detail: c.hasWhatsapp ? "لا بريد مؤكد — المراسلة بالبريد متوقفة. أضف بريداً أو استخدم واتساب." : "لا بريد ولا واتساب مؤكد — أكمل قنوات التواصل أولاً.", tone: "warning" };
  }
  const open = c.opportunities.find((o) => ["Qualified", "Contacted", "New"].includes(o.status));
  if (open && open.status === "Contacted") {
    return { kind: "followup", title: "بانتظار الرد", detail: open.nextAction || "أُرسل لها — راقب الرد والمتابعة المجدولة، لا ترسل من جديد قبل التهدئة.", tone: "primary" };
  }
  if (open) {
    return { kind: "draft", title: "جهّز أول مراسلة", detail: open.nextAction || "فرصة مؤهلة بلا مراسلة بعد — أنشئ مسودة وراجِعها قبل الإرسال.", tone: "primary" };
  }
  if (c.opportunities.length === 0) {
    return { kind: "opportunity", title: "أنشئ فرصة أو أهّل الشركة", detail: "لا فرص مرتبطة بعد — حدّد الاحتياج المستهدف قبل أي مراسلة.", tone: "primary" };
  }
  return { kind: "qualify", title: "راجِع حالة الفرص", detail: "كل الفرص محسومة/معلّقة — قرّر إعادة استهداف أو أرشفة.", tone: "primary" };
}
