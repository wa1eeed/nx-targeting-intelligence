"use server";
import { revalidatePath } from "next/cache";
import { env } from "@/lib/env";
import { handleRpc } from "@/lib/mcp/server";
import { getEmailProvider } from "@/lib/email/provider";
import { getResendFrom, getSettings, updateSettings, saveWritingGuidelines } from "@/lib/services/settings";
import { logOperation } from "@/lib/services/logger";
import { getSession } from "@/lib/auth";
import { createResendDomain, verifyResendDomain } from "@/lib/services/resend-domains";
import { setFlash } from "@/lib/flash";

/** Register a new domain in Resend (returns its DNS records to add at the registrar). */
export async function addResendDomainAction(formData: FormData): Promise<void> {
  const name = String(formData.get("name") ?? "").trim().replace(/^@/, "").toLowerCase();
  if (!name) return;
  const r = await createResendDomain(name);
  if (r.ok) {
    setFlash(`أُضيف النطاق ${name} — أضِف سجلاته ثم اضغط «تحقّق»`, "success");
    await logOperation({ tool: "ui.resend_add_domain", source: "ui", summary: `إضافة نطاق Resend: ${name}` }).catch(() => {});
  } else {
    setFlash(`تعذّر إضافة بنعتمد من: ${r.error ?? ""}`, "error");
  }
  revalidatePath("/settings");
}

/** Ask Resend to re-check a domain's DNS and update its verification status. */
export async function verifyResendDomainAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  const r = await verifyResendDomain(id);
  setFlash(r.ok ? "بدأ التحقق — قد يستغرق دقائق، ثم حدّث الصفحة" : `تعذّر التحقق: ${r.error ?? ""}`, r.ok ? "info" : "error");
  await logOperation({ tool: "ui.resend_verify_domain", source: "ui", summary: `تحقّق نطاق Resend` }).catch(() => {});
  revalidatePath("/settings");
}

export async function saveWritingGuidelinesAction(formData: FormData): Promise<void> {
  const by = (await getSession())?.email;
  await saveWritingGuidelines(
    {
      general: String(formData.get("general") ?? ""),
      email: String(formData.get("g_email") ?? ""),
      whatsapp: String(formData.get("g_whatsapp") ?? ""),
      call: String(formData.get("g_call") ?? ""),
    },
    by,
  );
  await logOperation({ tool: "ui.save_writing_guidelines", source: "ui", summary: `${by ?? "مستخدم"} حدّث مكتبة تعليمات الصياغة` });
  revalidatePath("/settings");
}

/** Exercises the MCP brain end-to-end in-process (tools/list) + token presence. */
export async function testMcpAction(): Promise<{ ok: boolean; tools?: number; error?: string; tokenSet: boolean }> {
  const tokenSet = !!env.mcpToken;
  try {
    const res: any = await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} } as any);
    const count = Array.isArray(res?.result?.tools) ? res.result.tools.length : 0;
    await logOperation({ tool: "ui.test_mcp", source: "ui", summary: `اختبار MCP: ${count} أداة` });
    return { ok: count > 0, tools: count, tokenSet };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "خطأ غير معروف", tokenSet };
  }
}

/** Sends a real test email to the manager address via the configured provider. */
export async function sendTestEmailAction(): Promise<{ ok: boolean; to?: string; error?: string }> {
  const provider = getEmailProvider();
  if (!provider.configured) return { ok: false, error: "provider_not_configured" };
  const from = await getResendFrom();
  if (!from) return { ok: false, error: "no_from_address" };
  const to = env.adminEmail;
  if (!to) return { ok: false, error: "no_admin_email" };

  const res = await provider.send({
    to,
    from,
    subject: "NX Targeting — رسالة اختبار",
    html: `<div dir="rtl" style="font-family:Tajawal,Arial,sans-serif;line-height:1.7">
      <p>هذه رسالة اختبار من منصة NX Targeting Intelligence.</p>
      <p>وصولها يؤكد أن إعداد Resend يعمل بشكل صحيح (المفتاح وعنوان المُرسِل).</p>
      <p style="color:#888;font-size:12px">${new Date().toISOString()}</p>
    </div>`,
    idempotencyKey: `test_${Date.now()}`,
  });
  await logOperation({
    tool: "ui.test_email",
    source: "ui",
    status: res.ok ? "ok" : "error",
    summary: res.ok ? `رسالة اختبار إلى ${to}` : `فشل اختبار البريد: ${res.error}`,
  });
  return res.ok ? { ok: true, to } : { ok: false, error: res.error };
}

/** Stores a UI-set Resend "from" override (used when RESEND_FROM env is unset). */
export async function saveSignatureAction(formData: FormData): Promise<void> {
  const g = (k: string) => String(formData.get(k) ?? "").trim();
  const sig = {
    enabled: formData.get("enabled") != null,
    closing: g("closing") || "مع التحية،",
    team: g("team"),
    brand: g("brand"),
    contactLabel: g("contactLabel") || "للاستفسار والتواصل",
    phone: g("phone"),
    email: g("email"),
    website: g("website"),
  };
  await updateSettings({ emailSignature: sig });
  await logOperation({ tool: "ui.save_signature", source: "ui", summary: "تحديث توقيع الرسائل" });
  revalidatePath("/settings");
}

export async function saveResendFromAction(formData: FormData): Promise<void> {
  const from = String(formData.get("from") ?? "").trim();
  const replyTo = String(formData.get("replyTo") ?? "").trim();
  const replyDomain = String(formData.get("replyDomain") ?? "").trim().replace(/^@/, "").toLowerCase();
  const sendingDomain = String(formData.get("sendingDomain") ?? "").trim().replace(/^@/, "").toLowerCase();
  const forwardEmail = String(formData.get("forwardEmail") ?? "").trim();
  const s = await getSettings();
  const rs = { ...((s.resendSettings as Record<string, unknown>) || {}), from, replyTo, replyDomain, sendingDomain, forwardEmail };
  await updateSettings({ resendSettings: rs });
  await logOperation({ tool: "ui.save_resend", source: "ui", summary: "تحديث إعدادات Resend (المُرسِل/الردّ/النطاق/الاستقبال)" });
  revalidatePath("/settings");
}
