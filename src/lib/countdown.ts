// Countdown maths for «بتطلع لحالها» (owner 2026-12-31): an elegant
// segmented timer (أيام/ساعات/دقائق/ثواني), honest about estimates — a
// queue-estimated slot is labelled «موعد تقديري», never fake precision.

export type CountdownParts = { days: number; hours: number; minutes: number; seconds: number; done: boolean };

export function splitCountdown(target: Date | string, now = new Date()): CountdownParts {
  const ms = new Date(target).getTime() - now.getTime();
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, done: true };
  const totalSeconds = Math.floor(ms / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    done: false,
  };
}

export function countdownLabel(parts: CountdownParts): string {
  if (parts.done) return "حان موعدها";
  const bits: string[] = [];
  if (parts.days) bits.push(`${parts.days} يوم`);
  if (parts.hours) bits.push(`${parts.hours} ساعة`);
  if (parts.minutes) bits.push(`${parts.minutes} دقيقة`);
  if (!bits.length) bits.push(`${parts.seconds} ثانية`);
  return `سيتم إرسالها خلال ${bits.join(" و")}`;
}

/** Estimated slot for a ready-queue position: spacing between automated
 *  sends and the hourly cap both push the slot; the daily cap pushes it
 *  to tomorrow's window. Estimate only — caller labels it as such. */
export function estimateQueueSlot(input: {
  position: number; // 0-based, oldest approved first
  spacingMinutes: number;
  hourlyLimit: number; // 0 = no hourly cap
  remainingToday: number; // daily capacity left today
  windowOpenAt: Date; // next/current window opening
  now?: Date;
}): { at: Date; tomorrow: boolean } {
  const now = input.now ?? new Date();
  const start = Math.max(now.getTime(), input.windowOpenAt.getTime());
  if (input.position >= input.remainingToday) {
    // Overflow: tomorrow's window opening (windowOpenAt is today's/next;
    // add a day when it is not already tomorrow).
    const base = new Date(input.windowOpenAt);
    const at = base.getTime() > now.getTime() && base.getUTCDate() !== now.getUTCDate()
      ? base
      : new Date(base.getTime() + 86400000);
    return { at, tomorrow: true };
  }
  const spacingMs = Math.max(0, input.spacingMinutes) * 60000 * input.position;
  const hourlyMs = input.hourlyLimit > 0
    ? Math.floor(input.position / input.hourlyLimit) * 3600000
    : 0;
  return { at: new Date(start + Math.max(spacingMs, hourlyMs)), tomorrow: false };
}

/** Bounce gauge maths: current rate vs stop threshold, distance to stop. */
export function bounceGauge(input: { ratePct: number; thresholdPct: number; sent: number; minSample: number }) {
  const pctOfThreshold = input.thresholdPct > 0
    ? Math.min(100, Math.round((input.ratePct / input.thresholdPct) * 100))
    : 0;
  const distancePct = Math.max(0, Math.round((input.thresholdPct - input.ratePct) * 10) / 10);
  const level = input.sent < input.minSample ? "warming"
    : input.ratePct >= input.thresholdPct ? "stopped"
    : pctOfThreshold >= 70 ? "near" : "safe";
  return { pctOfThreshold, distancePct, level };
}

/** Reply waiting age: label + urgency level by hours waited. */
export function replyWait(receivedAt: Date | string, now = new Date()) {
  const hours = Math.max(0, (now.getTime() - new Date(receivedAt).getTime()) / 3600000);
  const level = hours >= 24 ? "red" : hours >= 4 ? "amber" : "calm";
  const label = hours < 1 ? "ينتظر من أقل من ساعة"
    : hours < 2 ? "ينتظر من ساعة"
    : hours < 24 ? `ينتظر من ${Math.floor(hours)} ساعات`
    : hours < 48 ? "ينتظر من يوم"
    : `ينتظر من ${Math.floor(hours / 24)} أيام`;
  return { hours, level, label };
}

/** Daily goal progress. */
export function dailyGoal(sent: number, goal: number) {
  const remaining = Math.max(0, goal - sent);
  const pct = goal > 0 ? Math.min(100, Math.round((sent / goal) * 100)) : 0;
  return { sent, goal, remaining, pct, done: goal > 0 && sent >= goal };
}

/** Campaign funnel conversion between consecutive steps. */
export function funnelSteps(counts: number[]): Array<{ count: number; conversionPct: number | null }> {
  return counts.map((count, i) => ({
    count,
    conversionPct: i === 0 || counts[i - 1] === 0 ? null : Math.round((count / counts[i - 1]) * 100),
  }));
}

/** Template generation lead time (owner 2026-12-31): personalized content
 *  is generated this many hours before the step due date, so the card
 *  countdown targets a real generation moment, not the send date. */
export const GENERATION_LEAD_HOURS = 12;
export function generationAtFor(dueAt: Date | string): Date {
  return new Date(new Date(dueAt).getTime() - GENERATION_LEAD_HOURS * 3600000);
}
export function isGenerationDue(dueAt: Date | string, now = new Date()): boolean {
  return generationAtFor(dueAt).getTime() <= now.getTime();
}
export function generationCountdownLabel(parts: CountdownParts): string {
  if (parts.done) return "حان موعد توليد المحتوى";
  const bits: string[] = [];
  if (parts.days) bits.push(`${parts.days} يوم`);
  if (parts.hours) bits.push(`${parts.hours} ساعة`);
  if (parts.minutes) bits.push(`${parts.minutes} دقيقة`);
  if (!bits.length) bits.push(`${parts.seconds} ثانية`);
  return `سيتم توليد المحتوى خلال ${bits.join(" و")}`;
}
