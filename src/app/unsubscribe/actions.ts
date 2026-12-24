"use server";
import { redirect } from "next/navigation";
import { verifyUnsubscribe } from "@/lib/unsubscribe";
import { addSuppression, removeSuppression } from "@/lib/services/emails";
import { logOperation } from "@/lib/services/logger";

export async function confirmUnsubscribeAction(formData: FormData) {
  const e = String(formData.get("e") ?? "").trim().toLowerCase();
  const t = String(formData.get("t") ?? "");
  if (verifyUnsubscribe(e, t)) {
    await addSuppression(e, "unsubscribe").catch(() => {});
    await logOperation({ tool: "email.unsubscribe", source: "system", summary: `إلغاء اشتراك مؤكّد: ${e}` }).catch(() => {});
  }
  redirect(`/unsubscribe?e=${encodeURIComponent(e)}&t=${encodeURIComponent(t)}&done=1`);
}

/** Undo (Wave 6): same signed link can reverse a mistaken unsubscribe. */
export async function undoUnsubscribeAction(formData: FormData) {
  const e = String(formData.get("e") ?? "").trim().toLowerCase();
  const t = String(formData.get("t") ?? "");
  if (verifyUnsubscribe(e, t)) {
    await removeSuppression(e).catch(() => {});
    await logOperation({ tool: "email.resubscribe", source: "system", summary: `تراجع عن إلغاء اشتراك: ${e}` }).catch(() => {});
  }
  redirect(`/unsubscribe?e=${encodeURIComponent(e)}&t=${encodeURIComponent(t)}&undone=1`);
}
