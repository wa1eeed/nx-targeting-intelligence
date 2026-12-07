"use server";
import { revalidatePath } from "next/cache";
import {
  approveEmail,
  sendApprovedEmail,
  createEmailDraft,
  updateEmailDraft,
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

function parseJsonArray(fd: FormData, key: string) {
  const raw = fd.get(key);
  if (!raw) return undefined;
  try {
    const arr = JSON.parse(String(raw));
    return Array.isArray(arr) ? arr : undefined;
  } catch {
    return undefined;
  }
}
const parseMedia = (fd: FormData) => parseJsonArray(fd, "media");
const s = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v || undefined;
};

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
      language: s(formData, "language") ?? "ar",
      companyId: s(formData, "companyId") ?? null,
      opportunityId: s(formData, "opportunityId") ?? null,
      campaignId: s(formData, "campaignId") ?? null,
      targetingReason: s(formData, "targetingReason"),
      languageReason: s(formData, "languageReason"),
      companyAnalysis: s(formData, "companyAnalysis"),
      formatRationale: s(formData, "formatRationale"),
      targetingAdvice: s(formData, "targetingAdvice"),
      media: parseMedia(formData),
      attachments: parseJsonArray(formData, "attachments") as any,
    },
    "ui",
  );
  await logOperation({ tool: "ui.create_draft", source: "ui", summary: `مسودة إلى ${toEmail}` });
  revalidatePath("/messages");
}

export async function editDraftAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await updateEmailDraft(id, {
    subject: s(formData, "subject"),
    body: String(formData.get("body") ?? ""),
    language: s(formData, "language"),
    targetingReason: s(formData, "targetingReason"),
    languageReason: s(formData, "languageReason"),
    companyAnalysis: s(formData, "companyAnalysis"),
    formatRationale: s(formData, "formatRationale"),
    targetingAdvice: s(formData, "targetingAdvice"),
    media: parseMedia(formData),
    attachments: parseJsonArray(formData, "attachments") as any,
  });
  await logOperation({ tool: "ui.edit_draft", source: "ui", summary: `تعديل مسودة ${id}` });
  revalidatePath("/messages");
}

export async function suppressAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  await addSuppression(email, "manual");
  revalidatePath("/messages");
}
