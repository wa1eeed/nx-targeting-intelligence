"use server";
import { getSession } from "@/lib/auth";

/** Wizard «اكتب لي الرسالة بالذكاء» — session-gated, provider-agnostic. */
export async function generateWizardMessageAction(input: {
  product: string; targetDescription: string; objective: string; companyName: string;
  tone?: "friendly" | "professional" | "direct";
}) {
  if (!(await getSession())) return { ok: false, message: "سجل دخولك أول عشان تستخدم توليد الذكاء." };
  const { generateWizardMessage } = await import("@/lib/services/ai-access");
  return generateWizardMessage({
    product: String(input.product ?? "").slice(0, 300),
    targetDescription: String(input.targetDescription ?? "").slice(0, 500),
    objective: String(input.objective ?? "").slice(0, 300),
    companyName: String(input.companyName ?? "").slice(0, 200),
    tone: input.tone,
  });
}
