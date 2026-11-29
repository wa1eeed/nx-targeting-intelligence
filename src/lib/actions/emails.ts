"use server";
import { revalidatePath } from "next/cache";
import {
  approveEmail,
  sendApprovedEmail,
  createEmailDraft,
  addSuppression,
} from "@/lib/services/emails";
import { getSession } from "@/lib/auth";
import { logOperation } from "@/lib/services/logger";

export async function approveEmailAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await getSession();
  await approveEmail(id, session?.email ?? "manager", "ui");
  await logOperation({ tool: "ui.approve_email", source: "ui", summary: `اعتماد رسالة ${id}` });
  revalidatePath("/messages");
}

export async function sendEmailAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false as const, error: "no_id" };
  const res = await sendApprovedEmail({ id });
  await logOperation({
    tool: "ui.send_email",
    source: "ui",
    status: res.ok ? "ok" : "error",
    summary: res.ok ? `إرسال رسالة ${id}` : `فشل إرسال ${id}: ${(res as any).error}`,
  });
  revalidatePath("/messages");
  return res;
}

export async function createDraftAction(formData: FormData) {
  const toEmail = String(formData.get("toEmail") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  if (!toEmail || !subject) return;
  await createEmailDraft(
    {
      toEmail,
      subject,
      body,
      companyId: String(formData.get("companyId") ?? "") || null,
      opportunityId: String(formData.get("opportunityId") ?? "") || null,
      campaignId: String(formData.get("campaignId") ?? "") || null,
      targetingReason: String(formData.get("targetingReason") ?? ""),
    },
    "ui",
  );
  await logOperation({ tool: "ui.create_draft", source: "ui", summary: `مسودة إلى ${toEmail}` });
  revalidatePath("/messages");
}

export async function suppressAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  await addSuppression(email, "manual");
  revalidatePath("/messages");
}
