"use server";

import { revalidatePath } from "next/cache";
import { listStructuralFailures, requeueStructuralFailures } from "@/lib/services/requeue";

/** Owner-triggered structural-failure requeue (2026-12-29). Preview is
 *  read-only; execution requeues only never-sent structural failures back
 *  to Approved — caps/window still govern the actual resend. */
export async function previewStructuralFailuresAction() {
  const r = await listStructuralFailures({ limit: 200 });
  return {
    total: r.total,
    requeueable: r.requeueable,
    items: r.items.map((i) => ({
      emailId: i.emailId, toEmail: i.toEmail, subject: i.subject,
      companyName: i.companyName, failureLabelAr: i.failureLabelAr,
      nextStepAr: i.nextStepAr, blockedReasonAr: i.blockedReasonAr,
      attempts: i.attempts, requeueCount: i.requeueCount,
    })),
  };
}

export async function executeStructuralRequeueAction() {
  const r = await requeueStructuralFailures({ by: "owner", limit: 200 });
  revalidatePath("/followups");
  revalidatePath("/settings");
  return {
    requested: r.requested,
    requeued: r.requeued,
    skipped: r.skipped.map((s) => ({ toEmail: s.toEmail, reasonAr: s.reasonAr })),
  };
}
