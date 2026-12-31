import { getSettings } from "@/lib/services/settings";
import { getEmailProvider } from "@/lib/email/provider";
import { prisma } from "@/lib/prisma";
import { firstRunChecklist, setupComplete } from "@/lib/saas-readiness";
import { OnboardingChecklist } from "./onboarding-checklist";

/**
 * First-run setup checklist (SaaS phase 1). Completion comes from real
 * state; renders nothing once setup is complete. No MCP step: a tenant
 * runs the platform itself, MCP is an optional power layer.
 */
export async function OnboardingCard() {
  const [settings, campaignCount, reviewedMessageCount] = await Promise.all([
    getSettings(),
    prisma.campaign.count(),
    prisma.emailMessage.count({
      where: { direction: "Outbound", status: { in: ["Approved", "Queued", "Sent", "Delivered", "Opened", "Clicked"] } },
    }).catch(() => 0),
  ]);
  const cp = (settings.companyProfile ?? {}) as Record<string, string>;
  const state = {
    companyProfileDone: !!cp.legalName,
    offerDone: Array.isArray(settings.offerings) && settings.offerings.length > 0,
    emailConnected: getEmailProvider().configured,
    campaignCount,
    reviewedMessageCount,
  };
  if (setupComplete(state)) return null;
  return <OnboardingChecklist steps={firstRunChecklist(state)} />;
}
