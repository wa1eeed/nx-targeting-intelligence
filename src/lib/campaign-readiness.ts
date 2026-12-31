// Wave 6 campaign readiness + form validation (pure, tested).
// A campaign may always be saved as a draft; activating requires the
// minimum Claude needs to run it. The same checklist drives the live
// missing-items list in the form and the server-side activation gate.

/** One qualification default everywhere (form, run-path, action fallback). */
export const DEFAULT_MIN_QUALIFICATION = 50;

export type ReadinessItem = { key: string; label: string; done: boolean; required: boolean };

export function campaignReadiness(c: {
  name?: string | null;
  objective?: string | null;
  product?: string | null;
  targetDescription?: string | null;
  geoMarket?: string | null;
  targetingCriteria?: string | null;
  exclusionCriteria?: string | null;
  mode?: string | null;
}): ReadinessItem[] {
  const has = (v?: string | null) => !!(v ?? "").trim();
  return [
    { key: "name", label: "اسم الحملة", done: has(c.name), required: true },
    { key: "product", label: "المنتج أو الخدمة المراد تسويقها", done: has(c.product), required: true },
    { key: "target", label: "وصف العملاء المحتملين المستهدفين", done: has(c.targetDescription), required: true },
    { key: "criteria", label: "معايير الاستهداف", done: has(c.targetingCriteria), required: true },
    { key: "objective", label: "الهدف التجاري", done: has(c.objective), required: false },
    { key: "geo", label: "السوق الجغرافي", done: has(c.geoMarket), required: false },
    { key: "exclusion", label: "معايير الاستبعاد", done: has(c.exclusionCriteria), required: false },
  ];
}

export function missingRequired(c: Parameters<typeof campaignReadiness>[0]): ReadinessItem[] {
  return campaignReadiness(c).filter((i) => i.required && !i.done);
}
export function canActivate(c: Parameters<typeof campaignReadiness>[0]): boolean {
  return missingRequired(c).length === 0;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function validateCampaignNumbers(input: {
  minQualification?: number;
  companiesPerRun?: number;
  windowStart?: string;
  windowEnd?: string;
  campaignDailyLimit?: number;
  campaignHourlyLimit?: number;
  spacingMinutes?: number;
  cooldownHours?: number;
  bulkBatchSize?: number;
}): string[] {
  const errors: string[] = [];
  const inRange = (v: number | undefined, lo: number, hi: number, label: string) => {
    if (v !== undefined && (!Number.isFinite(v) || v < lo || v > hi)) errors.push(`${label} يجب أن يكون بين ${lo} و${hi}.`);
  };
  inRange(input.minQualification, 0, 100, "الحد الأدنى للتأهيل");
  inRange(input.companiesPerRun, 1, 100, "عدد العملاء المحتملين في الجولة");
  inRange(input.campaignDailyLimit, 0, 500, "الحد اليومي للحملة");
  inRange(input.campaignHourlyLimit, 0, 100, "الحد الساعي للحملة");
  inRange(input.spacingMinutes, 0, 120, "التباعد الآلي (دقائق)");
  inRange(input.cooldownHours, 0, 720, "التهدئة (ساعات)");
  inRange(input.bulkBatchSize, 1, 100, "حجم الدفعة الجماعية");
  if (input.windowStart && !HHMM.test(input.windowStart)) errors.push("نبدأ الإرسال من بصيغة HH:MM.");
  if (input.windowEnd && !HHMM.test(input.windowEnd)) errors.push("نوقف الإرسال عند بصيغة HH:MM.");
  if (input.windowStart && input.windowEnd && HHMM.test(input.windowStart) && HHMM.test(input.windowEnd) && input.windowEnd <= input.windowStart) {
    errors.push("نوقف الإرسال عند يجب أن تكون بعد بدايتها.");
  }
  return errors;
}
