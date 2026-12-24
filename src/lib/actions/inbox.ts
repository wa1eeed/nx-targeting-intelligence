"use server";
import { revalidatePath } from "next/cache";
import { setInboxDone, setReplyClassification } from "@/lib/services/emails";
import { getSession } from "@/lib/auth";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";
import type { ReplyClass } from "@/lib/reply-classify";

export async function setInboxDoneAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const done = String(formData.get("done") ?? "") === "1";
  if (!id) return;
  await setInboxDone(id, done, (await getSession())?.email);
  await logOperation({ tool: "ui.inbox_done", source: "ui", summary: `رد وارد ${id} ← ${done ? "منجز" : "مفتوح"}` });
  setFlash(done ? "عُلّم الرد كمنجز" : "أُعيد الرد إلى المفتوحة", "info");
  revalidatePath("/inbox");
}

/** Owner reclassification when Claude/rules got it wrong. Label only —
 *  never sends, suppresses, or changes opportunity status by itself. */
export async function reclassifyInboxAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const cls = String(formData.get("classification") ?? "") as ReplyClass;
  if (!id || !["interested", "other", "requested_stop", "auto_reply"].includes(cls)) return;
  await setReplyClassification(id, cls, { source: "owner" });
  await logOperation({ tool: "ui.inbox_reclassify", source: "ui", summary: `إعادة تصنيف رد ${id} ← ${cls} (المالك)` });
  setFlash("أُعيد تصنيف الرد", "info");
  revalidatePath("/inbox");
}
