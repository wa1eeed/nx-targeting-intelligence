"use server";

import { revalidatePath } from "next/cache";
import { tagKnownTestData } from "@/lib/services/test-data";

/** Test-data tagging (2026-12-29): preview (dryRun) first, apply only on
 *  explicit owner confirmation. Tagging never deletes — tagged companies
 *  leave stats/queues by default and can be un-tagged per company. */
export async function previewTagTestDataAction() {
  const r = await tagKnownTestData({ dryRun: true, by: "owner" });
  return { taggedCount: r.taggedCount, tagged: r.tagged, ownerEmailsChecked: r.ownerEmailsChecked };
}

export async function applyTagTestDataAction() {
  const r = await tagKnownTestData({ dryRun: false, by: "owner" });
  revalidatePath("/settings");
  revalidatePath("/followups");
  return { taggedCount: r.taggedCount, tagged: r.tagged, ownerEmailsChecked: r.ownerEmailsChecked };
}
