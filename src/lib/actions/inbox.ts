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

import {
  archiveInbox, restoreInboxFromArchive, trashInbox, restoreInboxFromTrash,
  deleteInboxPermanently, emptyInboxTrash,
} from "@/lib/services/emails";

async function inboxBoxAction(
  formData: FormData,
  run: (id: string, by?: string | null) => Promise<{ ok: boolean }>,
  tool: string,
  flash: string,
) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const res = await run(id, (await getSession())?.email);
  if (!res.ok) { setFlash("تعذّر تنفيذ الإجراء على هذا الرد", "error"); return; }
  await logOperation({ tool, source: "ui", summary: `رد وارد ${id} ← ${flash}` });
  setFlash(flash, "info");
  revalidatePath("/inbox");
}

export async function archiveInboxAction(formData: FormData) {
  await inboxBoxAction(formData, archiveInbox, "ui.inbox_archive", "أُرشف الرد — تجده في تبويب الأرشيف");
}
export async function restoreFromArchiveAction(formData: FormData) {
  await inboxBoxAction(formData, (id) => restoreInboxFromArchive(id), "ui.inbox_restore_archive", "أُعيد الرد إلى صندوق الوارد");
}
export async function trashInboxAction(formData: FormData) {
  await inboxBoxAction(formData, trashInbox, "ui.inbox_trash", "نُقل الرد إلى السلة — لم يُحذف نهائياً");
}
export async function restoreFromTrashAction(formData: FormData) {
  await inboxBoxAction(formData, (id) => restoreInboxFromTrash(id), "ui.inbox_restore_trash", "أُعيد الرد من السلة إلى صندوق الوارد");
}
/** Permanent delete — service refuses anything not in trash. */
export async function deleteInboxPermanentlyAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const res = await deleteInboxPermanently(id);
  if (!res.ok) { setFlash("الحذف النهائي من السلة فقط — انقل الرد للسلة أولاً", "error"); return; }
  await logOperation({ tool: "ui.inbox_delete_permanent", source: "ui", summary: `حذف نهائي لرد وارد ${id} من السلة` });
  setFlash("حُذف الرد نهائياً", "info");
  revalidatePath("/inbox");
}
/** Empty trash — permanently deletes all trashed replies, nothing else. */
export async function emptyInboxTrashAction() {
  const res = await emptyInboxTrash();
  await logOperation({ tool: "ui.inbox_empty_trash", source: "ui", summary: `إفراغ سلة الوارد: حذف نهائي ${res.deleted} رد` });
  setFlash(res.deleted ? `حُذف ${res.deleted} رد نهائياً من السلة` : "السلة فارغة أصلاً", "info");
  revalidatePath("/inbox");
}
