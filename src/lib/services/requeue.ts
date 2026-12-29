import { prisma } from "@/lib/prisma";
import { classifyProviderError, type ProviderFailure } from "./email-gate";
import { logOperation } from "./logger";
import { DISPATCHED_STATUSES } from "./campaign-gates";

/**
 * Structural-failure requeue (2026-12-29).
 *
 * A structural provider failure (unverified sending domain, invalid API
 * key, provider account/quota, bad From) means the message NEVER left —
 * the recipient saw nothing, no journey step was consumed, and the daily
 * cap was never charged (sentAt is null, status Failed is not a dispatched
 * status). Once the cause is fixed, these messages are requeued as-is:
 * same row, same content, same journeyStepId — no deletion, no duplicate
 * draft. The original provider error is preserved verbatim
 * (originalFailure + every attempt in deliveryEvents), requeueCount and
 * requeuedAt record each requeue, and a message whose step/company already
 * received a dispatched copy is skipped, never double-sent.
 *
 * This is what makes the 46 messages that failed on 2026-12-29 (Resend:
 * sending domain not verified, attempt 4) requeueable after deploy.
 */

export type StructuralFailureItem = {
  emailId: string;
  toEmail: string;
  subject: string;
  companyId: string | null;
  companyName: string | null;
  campaignId: string | null;
  opportunityId: string | null;
  journeyStepId: string | null;
  failureKind: string;
  failureCode: string;
  failureLabelAr: string;
  nextStepAr: string;
  originalError: string | null;
  attempts: number;
  requeueCount: number;
  failedAt: Date | null;
  /** Why this row cannot be requeued right now, or null when it can. */
  blockedReasonAr: string | null;
};

/** Extract the recorded provider error from a failed row: the stored
 *  originalFailure first, else the last send_failed delivery event (rows
 *  that failed before classification existed). */
export function recordedFailureError(row: {
  originalFailure?: string | null;
  deliveryEvents?: unknown;
}): string | null {
  if (row.originalFailure) return row.originalFailure;
  const events = Array.isArray(row.deliveryEvents) ? row.deliveryEvents : [];
  const failures = events.filter((e: any) => e?.type === "send_failed" && e?.error);
  return failures.length ? String(failures[failures.length - 1].error) : null;
}

export function classifyFailedRow(row: {
  failureKind?: string | null;
  failureCode?: string | null;
  originalFailure?: string | null;
  deliveryEvents?: unknown;
}): ProviderFailure {
  const recorded = recordedFailureError(row);
  if (recorded) return classifyProviderError(recorded);
  if (row.failureKind === "structural") {
    return {
      kind: "structural",
      code: row.failureCode ?? "structural_unknown",
      labelAr: "فشل بنيوي عند مزود البريد",
      nextStepAr: "أصلح سبب المزود ثم أعد الإدراج.",
      requeueable: true,
    };
  }
  return classifyProviderError(null);
}

async function duplicateDispatched(row: any): Promise<string | null> {
  // Same opportunity + same journey step already dispatched → the step was
  // consumed by another copy; requeueing would double-send the step.
  if (row.opportunityId && row.journeyStepId) {
    const dup = await prisma.emailMessage.findFirst({
      where: {
        id: { not: row.id }, direction: "Outbound",
        opportunityId: row.opportunityId, journeyStepId: row.journeyStepId,
        status: { in: [...DISPATCHED_STATUSES] },
      },
      select: { id: true },
    }).catch(() => null);
    if (dup) return "خطوة المتابعة هذي انرسلت فعلاً بنسخة ثانية — إعادة الإدراج بتكررها على العميل";
  }
  // Exact same message already dispatched to the same recipient.
  const exact = await prisma.emailMessage.findFirst({
    where: {
      id: { not: row.id }, direction: "Outbound",
      toEmail: row.toEmail, subject: row.subject, body: row.body,
      status: { in: [...DISPATCHED_STATUSES] },
    },
    select: { id: true },
  }).catch(() => null);
  if (exact) return "نفس الرسالة انرسلت فعلاً لنفس العنوان — إعادة الإدراج بتكررها";
  return null;
}

async function toItem(row: any): Promise<StructuralFailureItem> {
  const failure = classifyFailedRow(row);
  const events = Array.isArray(row.deliveryEvents) ? row.deliveryEvents : [];
  let blockedReasonAr: string | null = null;
  if (row.status !== "Failed") blockedReasonAr = `الرسالة بحالة ${row.status} — إعادة الإدراج للفاشلة فقط`;
  else if (row.sentAt) blockedReasonAr = "الرسالة طلعت فعلاً (لها وقت إرسال) — ما تعاد";
  else if (!failure.requeueable) blockedReasonAr = `الفشل مو بنيوي (${failure.labelAr}) — ما يعاد إدراجه بهذي الطريقة`;
  else if (!row.approvedAt) blockedReasonAr = "الرسالة ما كانت معتمدة قبل الفشل — تحتاج اعتماد أولاً";
  else blockedReasonAr = await duplicateDispatched(row);
  return {
    emailId: row.id,
    toEmail: row.toEmail,
    subject: row.subject,
    companyId: row.companyId ?? null,
    companyName: row.company?.nameAr || row.company?.nameEn || null,
    campaignId: row.campaignId ?? null,
    opportunityId: row.opportunityId ?? null,
    journeyStepId: row.journeyStepId ?? null,
    failureKind: failure.kind,
    failureCode: failure.code,
    failureLabelAr: failure.labelAr,
    nextStepAr: failure.nextStepAr,
    originalError: recordedFailureError(row),
    attempts: events.filter((e: any) => e?.type === "send_failed").length,
    requeueCount: row.requeueCount ?? 0,
    failedAt: row.failureAt ?? row.updatedAt ?? null,
    blockedReasonAr,
  };
}

/** All failed outbound mail whose recorded error is structural — including
 *  pre-classification rows (classified from their deliveryEvents). */
export async function listStructuralFailures(opts: { campaignId?: string; limit?: number } = {}) {
  const rows = await prisma.emailMessage.findMany({
    where: {
      direction: "Outbound", status: "Failed", sentAt: null,
      ...(opts.campaignId ? { campaignId: opts.campaignId } : {}),
    } as any,
    orderBy: { updatedAt: "asc" },
    take: Math.min(opts.limit ?? 200, 500),
    include: { company: { select: { nameAr: true, nameEn: true } } },
  }).catch(() => [] as any[]);
  const items: StructuralFailureItem[] = [];
  for (const row of rows as any[]) {
    const failure = classifyFailedRow(row);
    if (failure.kind !== "structural") continue;
    items.push(await toItem(row));
  }
  return {
    total: items.length,
    requeueable: items.filter((i) => !i.blockedReasonAr).length,
    items,
  };
}

export type RequeueResult = {
  dryRun: boolean;
  requested: number;
  requeued: number;
  skipped: Array<{ emailId: string; toEmail: string; reasonAr: string }>;
  items: StructuralFailureItem[];
};

/**
 * Requeue structural failures back to Approved for the dispatcher.
 * approvedAt is refreshed to now (the resend is a new dispatch decision,
 * so the auto-dispatch since-gate sees it), approvedBy records who
 * requeued, and the cooldown is exempted at send time for these rows.
 * Daily/hourly caps and the send window still apply to the actual resend
 * exactly as configured — requeue never bursts past the owner's limits.
 */
export async function requeueStructuralFailures(opts: {
  emailIds?: string[];
  campaignId?: string;
  limit?: number;
  by?: string;
  dryRun?: boolean;
} = {}): Promise<RequeueResult> {
  const by = opts.by ?? "owner";
  let rows: any[];
  if (opts.emailIds?.length) {
    rows = await prisma.emailMessage.findMany({
      where: { id: { in: opts.emailIds.slice(0, 500) } },
      include: { company: { select: { nameAr: true, nameEn: true } } },
    }).catch(() => []);
  } else {
    const listed = await listStructuralFailures({ campaignId: opts.campaignId, limit: opts.limit });
    const ids = listed.items.map((i) => i.emailId);
    rows = ids.length
      ? await prisma.emailMessage.findMany({
          where: { id: { in: ids } },
          include: { company: { select: { nameAr: true, nameEn: true } } },
        }).catch(() => [])
      : [];
  }

  const items: StructuralFailureItem[] = [];
  const skipped: RequeueResult["skipped"] = [];
  let requeued = 0;
  for (const row of rows) {
    const item = await toItem(row);
    items.push(item);
    if (item.blockedReasonAr) {
      skipped.push({ emailId: item.emailId, toEmail: item.toEmail, reasonAr: item.blockedReasonAr });
      continue;
    }
    if (opts.dryRun) { requeued++; continue; }
    const failure = classifyFailedRow(row);
    const events = Array.isArray(row.deliveryEvents) ? [...row.deliveryEvents] : [];
    events.push({
      type: "requeued", at: new Date().toISOString(), by,
      failureKind: failure.kind, failureCode: failure.code,
      originalError: item.originalError,
    });
    // Atomic claim: only a still-Failed, never-sent row flips to Approved.
    const claim = await prisma.emailMessage.updateMany({
      where: { id: row.id, status: "Failed", sentAt: null },
      data: {
        status: "Approved",
        approvedAt: new Date(),
        approvedBy: `requeue:${by}`,
        sendHoldReason: null,
        holdUntil: null,
        failureKind: failure.kind,
        failureCode: failure.code,
        originalFailure: row.originalFailure ?? item.originalError,
        requeueCount: { increment: 1 },
        requeuedAt: new Date(),
        deliveryEvents: events as any,
      } as any,
    }).catch(() => ({ count: 0 }));
    if (claim.count === 0) {
      skipped.push({ emailId: item.emailId, toEmail: item.toEmail, reasonAr: "تغيرت حالة الرسالة أثناء إعادة الإدراج — ما انلمست" });
      continue;
    }
    requeued++;
  }

  if (!opts.dryRun && requeued > 0) {
    await logOperation({
      tool: "email.requeue_structural", source: "ui",
      summary: `أُعيد إدراج ${requeued} رسالة فشلت بنيوياً عند المزود بواسطة ${by} — بترجع تطلع ضمن حدود الإرسال ونافذته، بلا حذف وبلا تكرار خطوة`,
      detail: { requeued, skipped, by, campaignId: opts.campaignId ?? null },
    }).catch(() => {});
  }
  return { dryRun: !!opts.dryRun, requested: rows.length, requeued, skipped, items };
}
