"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";
import { saveMessageGuide, restoreMessageGuideVersion, type GuideSection } from "@/lib/services/message-guide";

type SavePayload = { intro: string; sections: GuideSection[]; enforceRead: boolean; readValidityHours: number };

/** Save the whole guide (bumps version, pushes prior to history). Payload is JSON. */
export async function saveMessageGuideAction(payload: string): Promise<void> {
  const by = (await getSession())?.email;
  const data = JSON.parse(payload) as SavePayload;
  const next = await saveMessageGuide(data, by);
  await logOperation({ tool: "ui.save_message_guide", source: "ui", summary: `${by ?? "مستخدم"} حدّث قواعد الرسائل والإرسال (الإصدار ${next.version})` });
  setFlash("حُفظت قواعد الرسائل والإرسال");
  revalidatePath("/settings");
}

/** Restore a prior version's content as a new version. */
export async function restoreMessageGuideVersionAction(version: number): Promise<void> {
  const by = (await getSession())?.email;
  const next = await restoreMessageGuideVersion(version, by);
  await logOperation({ tool: "ui.restore_message_guide", source: "ui", summary: `${by ?? "مستخدم"} استرجع قواعد الرسائل والإرسال من الإصدار ${version} (أصبح ${next.version})` });
  setFlash("استُرجعت قواعد الرسائل والإرسال كإصدار جديد", "info");
  revalidatePath("/settings");
}
