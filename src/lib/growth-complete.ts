// Pure logic for the complete-growth backend (2026-12-29): journey validation
// + simulation, booking slots in a timezone, DNS record parsing, webhook
// backoff, nurture steps. No DB, no network — every function unit-tested.

import type { Journey, JourneyStep } from "./services/journey-types";

// ------------------------------------------------------------ journey rules
export type JourneyValidationError = { stepId: string | null; field: string; message: string };

const TRIGGERS = ["clicked", "opened", "no_open", "no_reply"];
const CHANNELS = ["email", "call", "whatsapp", "linkedin"];

/** Full pre-save validation with an Arabic message per error. A journey that
 *  fails here must never be saved (saveJourney enforces it server-side). */
export function validateJourney(journey: Journey): { ok: boolean; errors: JourneyValidationError[] } {
  const errors: JourneyValidationError[] = [];
  const steps = journey.steps ?? [];
  if (journey.enabled && steps.length === 0) {
    errors.push({ stepId: null, field: "steps", message: "المسار مفعّل لكن ما فيه أي خطوة — أضف خطوة أو أوقف المسار." });
  }
  if (steps.length > 12) {
    errors.push({ stepId: null, field: "steps", message: "الحد الأقصى 12 خطوة في المسار — اختصر الخطوات حتى لا تزعج العميل." });
  }
  const seen = new Set<string>();
  steps.forEach((s, i) => {
    const at = `الخطوة ${i + 1}${s.name ? ` «${s.name}»` : ""}`;
    if (!s.id || !String(s.id).trim()) errors.push({ stepId: null, field: "id", message: `${at}: ما لها معرف — كل خطوة تحتاج معرفاً ثابتاً.` });
    else if (seen.has(s.id)) errors.push({ stepId: s.id, field: "id", message: `${at}: معرفها مكرر (${s.id}) — المعرفات لازم تكون فريدة.` });
    else seen.add(s.id);
    if (!TRIGGERS.includes(s.trigger?.on)) errors.push({ stepId: s.id ?? null, field: "trigger", message: `${at}: شرط التشغيل غير معروف — اختر فتح أو نقر أو عدم فتح أو عدم رد.` });
    if ((s.trigger?.on === "no_open" || s.trigger?.on === "no_reply")) {
      const d = Number(s.trigger?.afterDays);
      if (!Number.isFinite(d) || d < 1 || d > 90) errors.push({ stepId: s.id ?? null, field: "afterDays", message: `${at}: أيام الانتظار لازم تكون بين 1 و90 يوماً.` });
    }
    const channel = s.channel ?? "email";
    if (!CHANNELS.includes(channel)) errors.push({ stepId: s.id ?? null, field: "channel", message: `${at}: القناة غير معروفة — بريد أو اتصال أو واتساب أو LinkedIn.` });
    if (channel !== "email" && s.action === "auto_send") {
      errors.push({ stepId: s.id ?? null, field: "action", message: `${at}: قنوات الاتصال والواتساب وLinkedIn مهام فقط — ما تُرسل تلقائياً أبداً.` });
    }
    if (channel === "email") {
      if (!s.subject?.trim()) errors.push({ stepId: s.id ?? null, field: "subject", message: `${at}: خطوة البريد تحتاج موضوعاً.` });
      if (!s.body?.trim()) errors.push({ stepId: s.id ?? null, field: "body", message: `${at}: خطوة البريد تحتاج نص رسالة — المسودة الفارغة ما تُرسل.` });
    }
    if (s.delayMinutes != null && (Number(s.delayMinutes) < 0 || Number(s.delayMinutes) > 60 * 24 * 30)) {
      errors.push({ stepId: s.id ?? null, field: "delayMinutes", message: `${at}: التأخير لازم يكون بين صفر و30 يوماً.` });
    }
    if (s.abTest?.enabled) {
      if (channel !== "email") errors.push({ stepId: s.id ?? null, field: "abTest", message: `${at}: اختبار A/B للبريد فقط.` });
      const split = Number(s.abTest.splitPercentB ?? 50);
      if (!Number.isFinite(split) || split < 5 || split > 95) errors.push({ stepId: s.id ?? null, field: "abTest.split", message: `${at}: نسبة النسخة B لازم تكون بين 5% و95%.` });
      if (!s.abTest.subjectB?.trim() && !s.abTest.bodyB?.trim()) errors.push({ stepId: s.id ?? null, field: "abTest.bodyB", message: `${at}: اختبار A/B مفعّل لكن النسخة B فارغة — اكتب موضوعاً أو نصاً مختلفاً.` });
    }
  });
  return { ok: errors.length === 0, errors };
}

export type JourneySimulationEvent = "opened" | "clicked" | "replied" | "bounced" | "booked" | "none";
export type JourneySimulationStep = {
  stepId: string; name: string; channel: string; trigger: string;
  outcome: "fires" | "skipped" | "exits";
  detail: string;
};

/** Simulate a hypothetical company through the journey (pure): given the
 *  events that happen, show the sequence and where it exits. Reply, bounce
 *  and booking exit immediately — nothing after them fires. */
export function simulateJourney(journey: Journey, events: JourneySimulationEvent[]): {
  steps: JourneySimulationStep[]; exitReason: string | null;
} {
  const happened = new Set(events);
  const exitEvent = (["replied", "bounced", "booked"] as const).find((e) => happened.has(e));
  const exitLabel: Record<string, string> = {
    replied: "العميل ردّ — يخرج من المسار فوراً وتتوقف كل المتابعات",
    bounced: "الرسالة ارتدت — يخرج من المسار ويُمنع العنوان",
    booked: "العميل حجز اجتماعاً — يخرج من المسار فوراً",
  };
  const steps: JourneySimulationStep[] = (journey.steps ?? []).map((s) => {
    const channel = s.channel ?? "email";
    const base = { stepId: s.id, name: s.name || s.id, channel, trigger: s.trigger.on };
    if (exitEvent) return { ...base, outcome: "exits" as const, detail: exitLabel[exitEvent] };
    switch (s.trigger.on) {
      case "clicked":
        return happened.has("clicked")
          ? { ...base, outcome: "fires" as const, detail: channel === "email" ? "نقر الرابط — تُجهّز الرسالة" : "نقر الرابط — تُنشأ مهمة لك، ما يُرسل شي تلقائياً" }
          : { ...base, outcome: "skipped" as const, detail: "ما نقر الرابط — الخطوة ما تشتغل" };
      case "opened":
        return happened.has("opened") || happened.has("clicked")
          ? { ...base, outcome: "fires" as const, detail: "فتح الرسالة — الخطوة تشتغل" }
          : { ...base, outcome: "skipped" as const, detail: "ما فتح الرسالة — الخطوة ما تشتغل" };
      case "no_open":
        return happened.has("opened") || happened.has("clicked")
          ? { ...base, outcome: "skipped" as const, detail: "فتح الرسالة — خطوة عدم الفتح ما تشتغل" }
          : { ...base, outcome: "fires" as const, detail: `ما فتح بعد ${s.trigger.afterDays ?? 3} أيام — الخطوة تشتغل` };
      case "no_reply":
        return { ...base, outcome: "fires" as const, detail: `ما ردّ بعد ${s.trigger.afterDays ?? 7} أيام — الرسالة الأخيرة` };
      default:
        return { ...base, outcome: "skipped" as const, detail: "شرط غير معروف" };
    }
  });
  return { steps, exitReason: exitEvent ? exitLabel[exitEvent] : null };
}

/** Reorder/add/remove helpers (pure) used by the journey-builder service. */
export function reorderSteps(steps: JourneyStep[], stepId: string, toIndex: number): JourneyStep[] {
  const from = steps.findIndex((s) => s.id === stepId);
  if (from < 0) return steps;
  const next = [...steps];
  const [moved] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, toIndex)), 0, moved);
  return next;
}

// ------------------------------------------------------------ booking slots
export type WeeklyHours = Record<string, [string, string][]>;
export type BookingSlot = { startsAt: string; endsAt: string; localLabel: string };

/** Offset (ms) of a timezone at an instant, via Intl. */
function tzOffsetMs(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** Convert a local wall-clock time in `timeZone` to a UTC Date. */
export function zonedTimeToUtc(
  y: number, mo: number, d: number, h: number, mi: number, timeZone: string,
): Date {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let utc = guess - tzOffsetMs(timeZone, new Date(guess));
  // One refinement pass settles DST edges.
  utc = guess - tzOffsetMs(timeZone, new Date(utc));
  return new Date(utc);
}

function localParts(at: Date, timeZone: string): { y: number; mo: number; d: number; weekday: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdays: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { y: Number(get("year")), mo: Number(get("month")), d: Number(get("day")), weekday: weekdays[get("weekday")] ?? 0 };
}

export type SlotSettings = {
  durationMinutes: number; bufferMinutes?: number; minNoticeHours?: number;
  maxDaysAhead?: number; timezone: string; weeklyHours: WeeklyHours;
};

/** Available slots from weekly hours, minus busy intervals (existing bookings
 *  expanded by buffer), respecting minimum notice and horizon. Pure. */
export function computeSlots(
  settings: SlotSettings,
  busy: { startsAt: Date | string; endsAt: Date | string }[],
  now = new Date(),
): BookingSlot[] {
  const duration = Math.max(5, settings.durationMinutes || 15);
  const buffer = Math.max(0, settings.bufferMinutes ?? 0);
  const earliest = now.getTime() + Math.max(0, settings.minNoticeHours ?? 0) * 3600000;
  const horizonDays = Math.max(1, Math.min(60, settings.maxDaysAhead ?? 14));
  const busyMs = busy.map((b) => ({
    start: new Date(b.startsAt).getTime() - buffer * 60000,
    end: new Date(b.endsAt).getTime() + buffer * 60000,
  }));
  const out: BookingSlot[] = [];
  const startLocal = localParts(now, settings.timezone);
  for (let dayOffset = 0; dayOffset <= horizonDays; dayOffset++) {
    const base = new Date(Date.UTC(startLocal.y, startLocal.mo - 1, startLocal.d + dayOffset));
    const y = base.getUTCFullYear(), mo = base.getUTCMonth() + 1, d = base.getUTCDate();
    const weekday = (startLocal.weekday + dayOffset) % 7;
    const ranges = settings.weeklyHours[String(weekday)] ?? [];
    for (const [from, to] of ranges) {
      const [fh, fm] = from.split(":").map(Number);
      const [th, tm] = to.split(":").map(Number);
      if (![fh, fm, th, tm].every(Number.isFinite)) continue;
      for (let mins = fh * 60 + fm; mins + duration <= th * 60 + tm; mins += duration + buffer) {
        const starts = zonedTimeToUtc(y, mo, d, Math.floor(mins / 60), mins % 60, settings.timezone);
        const ends = new Date(starts.getTime() + duration * 60000);
        if (starts.getTime() < earliest) continue;
        if (busyMs.some((b) => starts.getTime() < b.end && ends.getTime() > b.start)) continue;
        out.push({
          startsAt: starts.toISOString(), endsAt: ends.toISOString(),
          localLabel: new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
            timeZone: settings.timezone, weekday: "long", day: "numeric", month: "long", year: "numeric",
            hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true,
          }).format(starts),
        });
      }
    }
  }
  return out.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Is a requested start exactly one of the computed slots? (anti-tamper) */
export function isBookableSlot(settings: SlotSettings, busy: { startsAt: Date | string; endsAt: Date | string }[], startsAt: Date, now = new Date()): boolean {
  return computeSlots(settings, busy, now).some((s) => s.startsAt === startsAt.toISOString());
}

// ---------------------------------------------------------------- DNS parse
export type DnsCheck = {
  kind: "spf" | "dkim" | "dmarc";
  status: "ok" | "warn" | "fail" | "missing";
  record: string | null;
  detail: string;
  fixAr: string;
};

export function parseSpf(txtRecords: string[][]): DnsCheck {
  const flat = txtRecords.map((r) => r.join(""));
  const spf = flat.find((r) => /^v=spf1(\s|$)/i.test(r.trim()));
  if (!spf) return { kind: "spf", status: "missing", record: null, detail: "ما فيه سجل SPF على النطاق", fixAr: "أضف سجل TXT على جذر النطاق يبدأ بـ v=spf1 ويشمل مزود الإرسال (مثل include:_spf.resend.com) وينتهي بـ -all." };
  const lookups = (spf.match(/\b(include:|a:|mx:|exists:|redirect=)/g) ?? []).length;
  if (lookups > 10) return { kind: "spf", status: "fail", record: spf, detail: `سجل SPF فيه ${lookups} بحث DNS — الحد 10، والزائد يكسر التحقق`, fixAr: "اختصر سجل SPF: احذف الـ include القديمة وخلي مزودي الإرسال الفعليين فقط، تحت 10 عمليات بحث." };
  if (/\+all\b/.test(spf)) return { kind: "spf", status: "fail", record: spf, detail: "سجل SPF ينتهي بـ +all — يسمح لأي أحد يرسل باسمك", fixAr: "غيّر +all إلى -all في نهاية سجل SPF حتى يُرفض أي مرسل غير مصرح." };
  if (!/[-~]all\b/.test(spf)) return { kind: "spf", status: "warn", record: spf, detail: "سجل SPF بلا -all أو ~all في النهاية", fixAr: "أنهِ سجل SPF بـ -all (رفض صارم) أو ~all (رفض لين) حتى يكون واضح من المسموح له بالإرسال." };
  return { kind: "spf", status: "ok", record: spf, detail: "سجل SPF سليم ومغلق بـ all", fixAr: "" };
}

export function parseDmarc(txtRecords: string[][]): DnsCheck {
  const flat = txtRecords.map((r) => r.join(""));
  const rec = flat.find((r) => /^v=DMARC1/i.test(r.trim()));
  if (!rec) return { kind: "dmarc", status: "missing", record: null, detail: "ما فيه سجل DMARC على _dmarc", fixAr: "أضف سجل TXT على _dmarc بقيمة v=DMARC1; p=none; rua=mailto:dmarc@نطاقك ثم ارفع السياسة تدريجياً إلى quarantine ثم reject." };
  const policy = /p=(none|quarantine|reject)/i.exec(rec)?.[1]?.toLowerCase();
  if (!policy) return { kind: "dmarc", status: "fail", record: rec, detail: "سجل DMARC بلا سياسة p=", fixAr: "أضف p=none كبداية في سجل DMARC وراقب التقارير قبل الرفع إلى reject." };
  if (policy === "none") return { kind: "dmarc", status: "warn", record: rec, detail: "سياسة DMARC على p=none — مراقبة فقط بلا حماية", fixAr: "بعد أسبوع تقارير نظيفة ارفع p=none إلى p=quarantine ثم p=reject لحماية النطاق من الانتحال." };
  return { kind: "dmarc", status: "ok", record: rec, detail: `سياسة DMARC فعّالة: p=${policy}`, fixAr: "" };
}

export function parseDkim(selector: string, txtRecords: string[][]): DnsCheck {
  const flat = txtRecords.map((r) => r.join(""));
  const rec = flat.find((r) => /v=DKIM1|k=rsa|p=[A-Za-z0-9+/=]{20,}/.test(r));
  if (!rec) return { kind: "dkim", status: "missing", record: null, detail: `ما فيه مفتاح DKIM عند المحدد ${selector}`, fixAr: `انسخ سجل DKIM من مزود الإرسال (Resend ← Domains) وأضفه TXT على ${selector}._domainkey كما هو بدون قص.` };
  if (/p=\s*(;|$)/.test(rec)) return { kind: "dkim", status: "fail", record: rec, detail: `مفتاح DKIM عند ${selector} فارغ (ملغي)`, fixAr: "المفتاح ملغي — أنشئ مفتاح DKIM جديداً من مزود الإرسال وانشره قبل الإرسال." };
  return { kind: "dkim", status: "ok", record: rec.slice(0, 120), detail: `مفتاح DKIM منشور عند ${selector}`, fixAr: "" };
}

// ------------------------------------------------------------- webhook retry
/** Exponential backoff minutes per attempt (1-based): 1, 5, 30, 120, 720. */
export function webhookBackoffMinutes(attempt: number): number {
  return [1, 5, 30, 120, 720][Math.max(0, Math.min(4, attempt - 1))];
}
export const WEBHOOK_MAX_ATTEMPTS = 5;

// ------------------------------------------------------------------ nurture
/** Separate nurture journey for CONFIRMED subscribers only. Steps are owner
 *  tasks (no auto-send); reply/booking/unsubscribe exits immediately. */
export const NURTURE_STEPS = [
  { step: 0, afterDays: 0, channel: "email_review", title: "رحّب بالمشترك الجديد", instructions: "مشترك أكّد اشتراكه بنفسه — أرسل له ترحيباً شخصياً منك أو اتصل، ما نرسل تلقائياً." },
  { step: 1, afterDays: 3, channel: "email_review", title: "شارك قيمة مع المشترك", instructions: "شارك المشترك مثالاً من نشاطه هو (مو نشاطنا) يوضح وش يقدر النظام يسوي له." },
  { step: 2, afterDays: 7, channel: "call", title: "اتصال بالمشترك", instructions: "اتصل بالمشترك واعرض مكالمة عرض قصيرة، أو أرسل له رابط الحجز." },
] as const;
export const NURTURE_EXIT_REASONS = ["replied", "booked", "unsubscribed", "owner_stopped"] as const;
