"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { logOperation } from "@/lib/services/logger";
import { setFlash } from "@/lib/flash";
import { saveLandingGuide, restoreLandingGuideVersion, type LandingSection } from "@/lib/services/landing-guide";

type SavePayload = { intro: string; sections: LandingSection[]; enforceRead: boolean; readValidityHours: number };

export async function saveLandingGuideAction(payload: string): Promise<void> {
  const by = (await getSession())?.email;
  const data = JSON.parse(payload) as SavePayload;
  const next = await saveLandingGuide(data, by);
  await logOperation({ tool: "ui.save_landing_guide", source: "ui", summary: `${by ?? "مستخدم"} حدّث دليل تصميم صفحات الهبوط (الإصدار ${next.version})` });
  setFlash("حُفظ دليل تصميم صفحات الهبوط");
  revalidatePath("/settings");
}

export async function restoreLandingGuideVersionAction(version: number): Promise<void> {
  const by = (await getSession())?.email;
  const next = await restoreLandingGuideVersion(version, by);
  await logOperation({ tool: "ui.restore_landing_guide", source: "ui", summary: `${by ?? "مستخدم"} استرجع دليل الهبوط من الإصدار ${version} (أصبح ${next.version})` });
  setFlash("استُرجع دليل تصميم صفحات الهبوط كإصدار جديد", "info");
  revalidatePath("/settings");
}
