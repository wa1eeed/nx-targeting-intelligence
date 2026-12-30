import { prisma } from "@/lib/prisma";
import { createHash, randomBytes } from "crypto";
import { computeSlots, isBookableSlot, type WeeklyHours } from "@/lib/growth-complete";
import { createChannelTask } from "./channel-tasks";
import { createNotification } from "./notifications-center";
import { logActivity } from "./activity";
import { logOperation } from "./logger";

/** Meeting booking: settings (days/hours/timezone), public link, conflict
 *  prevention, confirmation + reminder as records/tasks. No email is sent
 *  from here — confirmation/reminder ride existing approved paths only.
 *  CalendarSync is a swappable adapter; demo mode is the default and needs
 *  no account. A live provider plugs in behind the same interface. */

export interface CalendarSyncAdapter {
  provider: string;
  createEvent(input: { title: string; startsAt: Date; endsAt: Date; attendeeEmail: string; notes?: string }): Promise<{ ok: boolean; eventId?: string; error?: string }>;
  cancelEvent(eventId: string): Promise<{ ok: boolean; error?: string }>;
  testConnection(): Promise<{ ok: boolean; mode: string; detail: string }>;
}

/** Demo adapter: records the event id locally, talks to nobody. */
export const demoCalendarSync: CalendarSyncAdapter = {
  provider: "demo",
  async createEvent() { return { ok: true, eventId: `demo-${randomBytes(6).toString("hex")}` }; },
  async cancelEvent() { return { ok: true }; },
  async testConnection() { return { ok: true, mode: "demo", detail: "وضع تجريبي — الحجوزات تُسجل في المنصة بدون تقويم خارجي" }; },
};

/** Live seam: selected only when the owner configures provider=calendar
 *  mode=live with credentials; until a real provider is wired it reports
 *  honestly instead of pretending to sync. */
export function liveCalendarSync(config: Record<string, any>): CalendarSyncAdapter {
  const configured = !!(config?.apiKey || config?.accessToken || config?.calendarId);
  return {
    provider: "live",
    async createEvent() {
      return configured
        ? { ok: false, error: "calendar_provider_not_wired: المزود الحي غير موصول بعد — الحجز محفوظ في المنصة" }
        : { ok: false, error: "calendar_not_configured" };
    },
    async cancelEvent() { return { ok: false, error: "calendar_provider_not_wired" }; },
    async testConnection() {
      return { ok: false, mode: "live", detail: configured ? "بيانات التقويم موجودة لكن المزود الحي غير موصول بعد" : "ما فيه بيانات تقويم — الوضع التجريبي يعمل بدون حساب" };
    },
  };
}

export async function getCalendarSync(): Promise<CalendarSyncAdapter> {
  const cfg = await prisma.connectorConfig.findUnique({ where: { provider: "calendar" } }).catch(() => null);
  if (cfg?.enabled && cfg.mode === "live") {
    const { decryptJson } = await import("@/lib/secret-box");
    return liveCalendarSync(decryptJson(cfg.configEncrypted));
  }
  return demoCalendarSync;
}

const DEFAULT_WEEKLY: WeeklyHours = {
  "0": [["09:00", "17:00"]], "1": [["09:00", "17:00"]], "2": [["09:00", "17:00"]],
  "3": [["09:00", "17:00"]], "4": [["09:00", "17:00"]],
};

export async function getBookingSettings(slug = "meeting") {
  const existing = await prisma.bookingSettings.findUnique({ where: { slug } }).catch(() => null);
  if (existing) return existing;
  return prisma.bookingSettings.create({ data: { slug, weeklyHours: DEFAULT_WEEKLY as any } });
}

export async function updateBookingSettings(slug: string, patch: Record<string, any>) {
  const allowed = ["enabled", "title", "description", "durationMinutes", "bufferMinutes", "minNoticeHours", "maxDaysAhead", "timezone", "weeklyHours"];
  const data: any = {};
  for (const k of allowed) if (patch[k] !== undefined) data[k] = patch[k];
  if (data.durationMinutes !== undefined) data.durationMinutes = Math.max(5, Math.min(240, Number(data.durationMinutes) || 15));
  if (data.timezone) {
    try { new Intl.DateTimeFormat("en", { timeZone: data.timezone }); }
    catch { return { ok: false as const, error: "المنطقة الزمنية غير معروفة — مثال: Asia/Riyadh" }; }
  }
  await getBookingSettings(slug);
  const settings = await prisma.bookingSettings.update({ where: { slug }, data });
  return { ok: true as const, settings };
}

function slotSettingsOf(s: any) {
  return {
    durationMinutes: s.durationMinutes, bufferMinutes: s.bufferMinutes,
    minNoticeHours: s.minNoticeHours, maxDaysAhead: s.maxDaysAhead,
    timezone: s.timezone, weeklyHours: (s.weeklyHours ?? {}) as WeeklyHours,
  };
}

export async function getAvailableSlots(slug = "meeting", now = new Date()) {
  const settings = await getBookingSettings(slug);
  if (!settings.enabled) return { enabled: false, settings: publicSettings(settings), slots: [] as ReturnType<typeof computeSlots> };
  const busy = await prisma.booking.findMany({
    where: { settingsId: settings.id, status: "confirmed", startsAt: { gte: now } },
    select: { startsAt: true, endsAt: true },
  });
  return { enabled: true, settings: publicSettings(settings), slots: computeSlots(slotSettingsOf(settings), busy, now) };
}

function publicSettings(s: any) {
  return { slug: s.slug, title: s.title, description: s.description, durationMinutes: s.durationMinutes, timezone: s.timezone };
}

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** Public booking. Validates the slot against freshly computed availability
 *  (anti-tamper + conflict prevention), exits nurture, stops chasing tasks,
 *  creates a reminder task + notification. Sends nothing. */
export async function createBooking(slug: string, input: {
  name: string; email: string; phone?: string; companyName?: string;
  startsAt: string; notes?: string; companyId?: string; opportunityId?: string;
}, now = new Date()) {
  const settings = await getBookingSettings(slug);
  if (!settings.enabled) return { ok: false as const, error: "الحجز غير مفعّل حالياً" };
  const email = (input.email || "").trim().toLowerCase();
  if (!input.name?.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { ok: false as const, error: "الاسم وبريد صحيح مطلوبان للحجز" };
  }
  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) return { ok: false as const, error: "وقت الحجز غير صالح" };
  const busy = await prisma.booking.findMany({
    where: { settingsId: settings.id, status: "confirmed", startsAt: { gte: now } },
    select: { startsAt: true, endsAt: true },
  });
  if (!isBookableSlot(slotSettingsOf(settings), busy, startsAt, now)) {
    return { ok: false as const, error: "هذا الموعد ما عاد متاح — اختر موعداً ثانياً من القائمة" };
  }
  const endsAt = new Date(startsAt.getTime() + settings.durationMinutes * 60000);
  const cancelToken = randomBytes(18).toString("hex");
  // Resolve company by email domain match when not given.
  let companyId = input.companyId ?? null;
  if (!companyId) {
    const company = await prisma.company.findFirst({
      where: { OR: [{ email }, { salesEmail: email }, { adminEmail: email }, { procurementEmail: email }] },
      select: { id: true },
    }).catch(() => null);
    companyId = company?.id ?? null;
  }
  const booking = await prisma.booking.create({
    data: {
      settingsId: settings.id, name: input.name.trim(), email,
      phone: input.phone?.trim() || null, companyName: input.companyName?.trim() || null,
      companyId, opportunityId: input.opportunityId ?? null,
      startsAt, endsAt, timezone: settings.timezone,
      notes: input.notes?.slice(0, 1000) || null, cancelTokenHash: hashToken(cancelToken),
    },
  });
  const calendar = await getCalendarSync();
  const ev = await calendar.createEvent({
    title: `${settings.title} — ${booking.name}`, startsAt, endsAt, attendeeEmail: email, notes: input.notes,
  }).catch(() => ({ ok: false as const }));
  if ((ev as any).eventId) {
    await prisma.booking.update({ where: { id: booking.id }, data: { calendarEventId: (ev as any).eventId, calendarProvider: calendar.provider } }).catch(() => {});
  }
  const reminder = await createChannelTask({
    channel: "meeting_reminder",
    title: `تذكير اجتماع: ${booking.name}${booking.companyName ? ` (${booking.companyName})` : ""}`,
    instructions: `اجتماع ${settings.durationMinutes} دقيقة مع ${booking.name} (${email}${booking.phone ? `، ${booking.phone}` : ""}). أكّد الموعد بنفسك عبر قناة معتمدة — المنصة ما ترسل تأكيداً تلقائياً.`,
    dueAt: new Date(startsAt.getTime() - 60 * 60000),
    companyId, opportunityId: input.opportunityId ?? null,
    dedupeKey: `booking-reminder:${booking.id}`,
  }).catch(() => null);
  if (reminder?.task) {
    await prisma.booking.update({ where: { id: booking.id }, data: { reminderTaskId: reminder.task.id } }).catch(() => {});
  }
  // Booking exits nurture immediately and stops chasing channel tasks.
  const { exitNurtureForEmail } = await import("./subscribers");
  await exitNurtureForEmail(email, "booked").catch(() => 0);
  if (companyId) {
    const { cancelChannelTasksFor } = await import("./channel-tasks");
    await cancelChannelTasksFor({ companyId, reason: "حجز اجتماع" }).catch(() => 0);
    await logActivity({ type: "followup", summary: `حجز اجتماع: ${booking.name} — ${startsAt.toISOString()}`,
      companyId, opportunityId: input.opportunityId ?? undefined, source: "system" }).catch(() => {});
  }
  await createNotification({
    kind: "booking", title: `حجز اجتماع جديد: ${booking.name}`,
    body: `${booking.companyName ?? email} — ${startsAt.toLocaleString("ar-SA-u-ca-gregory-nu-latn", { timeZone: settings.timezone })}`,
    href: companyId ? `/companies/${companyId}` : "/followups",
    companyId, opportunityId: input.opportunityId ?? null, dedupeKey: `booking:${booking.id}`,
  }).catch(() => {});
  await logOperation({ tool: "public.booking", source: "system", summary: `حجز اجتماع ${booking.name} (${email}) ${startsAt.toISOString()}` }).catch(() => {});
  return { ok: true as const, booking: { id: booking.id, startsAt, endsAt, timezone: settings.timezone }, cancelToken };
}

export async function cancelBooking(bookingId: string, cancelToken?: string, byOwner = false) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.status !== "confirmed") return { ok: false as const, error: "الحجز غير موجود أو ملغي" };
  if (!byOwner && (!cancelToken || hashToken(cancelToken) !== booking.cancelTokenHash)) {
    return { ok: false as const, error: "رابط الإلغاء غير صالح" };
  }
  await prisma.booking.update({ where: { id: bookingId }, data: { status: "cancelled" } });
  if (booking.reminderTaskId) {
    await prisma.journeyTask.updateMany({ where: { id: booking.reminderTaskId, status: { in: ["pending", "snoozed"] } },
      data: { status: "cancelled", cancelledAt: new Date(), cancelReason: "أُلغي الاجتماع" } }).catch(() => {});
  }
  if (booking.calendarEventId) {
    const calendar = await getCalendarSync();
    await calendar.cancelEvent(booking.calendarEventId).catch(() => {});
  }
  return { ok: true as const };
}

export async function listBookings(opts: { status?: string; from?: Date; take?: number } = {}) {
  const where: any = {};
  if (opts.status) where.status = opts.status;
  if (opts.from) where.startsAt = { gte: opts.from };
  return prisma.booking.findMany({ where, orderBy: { startsAt: "asc" }, take: Math.min(opts.take ?? 100, 200) });
}
