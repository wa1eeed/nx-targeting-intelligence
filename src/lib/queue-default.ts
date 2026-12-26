// Queue campaign-filter default (pure, tested).
//
// Owner decision 2026-12-26: opening the queue with no campaign filter must
// land on the ACTIVE contractors campaign, not on «كل الحملات» (which mixed
// in stopped/insurance mail and hid the live work). «كل الحملات» stays one
// explicit choice away via the __all__ sentinel, so the default never traps
// the owner. If no active contractors campaign exists, fall back to all —
// never to an empty guessed filter.

export const ALL_CAMPAIGNS = "__all__";
export const NO_CAMPAIGN = "__none__";
/** Explicit scope: Active + sending not paused. Settings live-status counts
 *  this scope, so its link must land on exactly this scope — never on the
 *  default contractors filter or on all campaigns (owner mismatch report). */
export const ACTIVE_CAMPAIGNS = "__active__";

export type QueueCampaignOption = {
  id: string;
  name: string;
  status?: string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
};

/** Contractors campaign by name: Arabic مقاول/مقاولات, Muqawil, contractors. */
export function isContractorsCampaignName(name: string | null | undefined): boolean {
  return /مقاول|muqawil|contractor/i.test(name ?? "");
}

/** The active contractors campaign (most recently updated when several). */
export function pickDefaultQueueCampaign(
  campaigns: QueueCampaignOption[],
): QueueCampaignOption | null {
  const matches = campaigns.filter(
    (c) => c.status === "Active" && isContractorsCampaignName(c.name),
  );
  if (!matches.length) return null;
  const ts = (c: QueueCampaignOption) =>
    new Date(c.updatedAt ?? c.createdAt ?? 0).getTime() || 0;
  return [...matches].sort((a, b) => ts(b) - ts(a))[0];
}

export type ResolvedQueueFilter = {
  /** Effective filter: a campaign id, __all__, or __none__. */
  campaignId: string;
  /** True when the owner gave no filter and we applied the default. */
  isDefault: boolean;
  defaultCampaign: QueueCampaignOption | null;
};

/** Resolve the ?campaignId= param: absent → active contractors campaign
 *  (or __all__ when none exists); explicit values pass through untouched. */
export function resolveQueueCampaignFilter(
  param: string | null | undefined,
  campaigns: QueueCampaignOption[],
): ResolvedQueueFilter {
  const defaultCampaign = pickDefaultQueueCampaign(campaigns);
  const explicit = (param ?? "").trim();
  if (explicit) return { campaignId: explicit, isDefault: false, defaultCampaign };
  return {
    campaignId: defaultCampaign?.id ?? ALL_CAMPAIGNS,
    isDefault: !!defaultCampaign,
    defaultCampaign,
  };
}
