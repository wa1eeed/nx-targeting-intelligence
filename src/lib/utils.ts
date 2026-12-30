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

// One timestamp language platform-wide (owner 2026-12-31): numeric only,
// no Arabic/English weekday or month names — DD/MM/YYYY, hh:mm:ss AM/PM,
// 12-hour with seconds, Latin digits, Asia/Riyadh, bidi-isolated LTR so
// date and time never swap inside RTL text. Locale-ready: ar (default)
// DD/MM/YYYY, en MM/DD/YYYY. Every surface uses these shared formatters.
const TZ = "Asia/Riyadh";
const LRI = "\u2066", PDI = "\u2069";

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, day: "2-digit", month: "2-digit", year: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit", hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return {
    day: get("day"), month: get("month"), year: get("year"),
    hour24: Number(get("hour")) % 24, minute: get("minute"), second: get("second"),
  };
}
function time12(hour24: number, minute: string, second: string): string {
  const period = hour24 < 12 ? "AM" : "PM";
  const h = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(h).padStart(2, "0")}:${minute}:${second} ${period}`;
}

/** Full timestamp: ar DD/MM/YYYY, en MM/DD/YYYY, both hh:mm:ss AM/PM. */
export function formatFullTimestamp(
  d: Date | string | null | undefined,
  locale: "ar" | "en" = "ar",
  timeZone: string = TZ,
): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (!Number.isFinite(date.getTime())) return "—";
  const p = zonedParts(date, timeZone);
  const datePart = locale === "en" ? `${p.month}/${p.day}/${p.year}` : `${p.day}/${p.month}/${p.year}`;
  return `${LRI}${datePart}, ${time12(p.hour24, p.minute, p.second)}${PDI}`;
}

/** Pure date field (no time exists): DD/MM/YYYY (ar) / MM/DD/YYYY (en). */
export function formatDate(
  d: Date | string | null | undefined,
  locale: "ar" | "en" = "ar",
  timeZone: string = TZ,
): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  if (!Number.isFinite(date.getTime())) return "—";
  const p = zonedParts(date, timeZone);
  const datePart = locale === "en" ? `${p.month}/${p.day}/${p.year}` : `${p.day}/${p.month}/${p.year}`;
  return `${LRI}${datePart}${PDI}`;
}

export function formatDateTime(d: Date | string | null | undefined): string {
  return formatFullTimestamp(d);
}

/** Full timestamp for tooltips/audit views — same format, no second language. */
export function formatDateTimeFull(d: Date | string | null | undefined): string {
  return formatFullTimestamp(d);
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
