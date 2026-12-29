import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** The riyal label used across the UI. SAR (and an empty currency) render as the Arabic
 *  "ر.س"; any other currency keeps its code. One place so money reads consistently. */
export function currencyLabel(code?: string | null): string {
  return !code || code === "SAR" ? "ر.س" : code;
}

/** Format an amount (in major units, e.g. riyals) with a thousands separator + currency. */
export function formatMoney(amount: number, currency?: string | null): string {
  return `${Math.round(amount).toLocaleString("en")} ${currencyLabel(currency)}`;
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    // Still compare to reduce timing signal, but length differs → false.
    let diff = 1;
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    }
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Timestamps are shown in clear English (Latin digits), Gregorian calendar, and
// pinned to Saudi time (Asia/Riyadh, UTC+3) regardless of the server's timezone
// or the UI language — so times are always accurate for the manager.
const TZ = "Asia/Riyadh";

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: TZ,
  }).format(date);
}

export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: TZ,
  }).format(date);
}

/** Full, detailed timestamp (weekday + date + seconds), Saudi time — for hover
 *  tooltips and audit views where exact time matters. */
export function formatDateTimeFull(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: TZ,
  }).format(date) + " (KSA)";
}

/** Relative time in plain Arabic with Latin digits (UX standard
 *  2026-12-29: one date language across the platform, never English
 *  "minute ago" inside an Arabic surface). */
export function timeAgo(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  const sec = Math.round((Date.now() - date.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("ar-SA-u-nu-latn", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  if (sec < 45) return "الآن";
  for (const [unit, s] of units) {
    if (Math.abs(sec) >= s || unit === "minute") {
      return rtf.format(-Math.round(sec / s), unit);
    }
  }
  return "الآن";
}
