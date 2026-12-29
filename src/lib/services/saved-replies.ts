import { prisma } from "@/lib/prisma";
import { SAVED_REPLIES, classifyReplyIntent, type ReplyIntent } from "@/lib/growth";

/** Saved-reply CRUD. Rows are owner-editable; the built-in Saudi-register set
 *  seeds the table on first read so the inbox is never empty. Copy/insert
 *  only — nothing here sends. */

export async function ensureSavedRepliesSeeded(): Promise<void> {
  const count = await prisma.savedReply.count().catch(() => 0);
  if (count > 0) return;
  await prisma.savedReply.createMany({
    data: SAVED_REPLIES.map((r, i) => ({ label: r.label, intent: r.intent ?? null, body: r.text, sortOrder: i })),
  }).catch(() => {});
}

export async function listSavedReplies(opts: { intent?: string; activeOnly?: boolean } = {}) {
  await ensureSavedRepliesSeeded();
  const where: any = {};
  if (opts.activeOnly !== false) where.active = true;
  if (opts.intent) where.intent = opts.intent;
  return prisma.savedReply.findMany({ where, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
}

/** Best matches first for a reply text/intent (inbox quick-reply order). */
export async function savedRepliesForReply(text: string) {
  const intent = classifyReplyIntent(text);
  const all = await listSavedReplies();
  return {
    intent,
    replies: [...all].sort((a, b) => Number(b.intent === intent) - Number(a.intent === intent)),
  };
}

export async function createSavedReply(input: { label: string; body: string; intent?: ReplyIntent | string | null; sortOrder?: number }) {
  if (!input.label?.trim() || !input.body?.trim()) return { ok: false as const, error: "العنوان والنص مطلوبان" };
  const row = await prisma.savedReply.create({
    data: { label: input.label.trim(), body: input.body.trim(), intent: input.intent ?? null, sortOrder: input.sortOrder ?? 0 },
  });
  return { ok: true as const, reply: row };
}

export async function updateSavedReply(id: string, patch: { label?: string; body?: string; intent?: string | null; active?: boolean; sortOrder?: number }) {
  const data: any = {};
  if (patch.label !== undefined) data.label = patch.label.trim();
  if (patch.body !== undefined) data.body = patch.body.trim();
  if (patch.intent !== undefined) data.intent = patch.intent;
  if (patch.active !== undefined) data.active = patch.active;
  if (patch.sortOrder !== undefined) data.sortOrder = patch.sortOrder;
  if (data.label === "" || data.body === "") return { ok: false as const, error: "العنوان والنص ما يكونان فارغين" };
  const row = await prisma.savedReply.update({ where: { id }, data }).catch(() => null);
  return row ? { ok: true as const, reply: row } : { ok: false as const, error: "غير موجود" };
}

export async function deleteSavedReply(id: string) {
  const res = await prisma.savedReply.deleteMany({ where: { id } });
  return { ok: res.count > 0 };
}
