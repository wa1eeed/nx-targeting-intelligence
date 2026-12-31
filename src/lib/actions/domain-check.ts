"use server";
import { getSession } from "@/lib/auth";

/** Guided sending-domain verify: real DNS lookup, per-record pass/fail. */
export async function checkSendingDomainAction(domain: string) {
  if (!(await getSession())) return { ok: false as const, error: "سجل دخولك أول عشان تتحقق من النطاق." };
  const { checkDomainDns } = await import("@/lib/services/deliverability-center");
  return checkDomainDns(String(domain ?? "").slice(0, 200));
}
