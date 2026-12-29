import { prisma } from "@/lib/prisma";
import { parseJourney } from "./journey";
import type { Journey, JourneyStep } from "./journey-types";
import { validateJourney, simulateJourney, reorderSteps, type JourneySimulationEvent } from "@/lib/growth-complete";
import { logOperation } from "./logger";

export { validateJourney, simulateJourney };

/** Journey builder service: validate-before-save (Arabic error per problem),
 *  simulation, and step add/remove/reorder. Saving goes through the same
 *  campaign.journey JSON the engine reads — approval modes, limits and the
 *  send window are untouched. */

export async function getCampaignJourney(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId }, select: { id: true, name: true, journey: true, status: true, mode: true },
  });
  if (!campaign) return null;
  const journey = parseJourney(campaign.journey);
  return { campaignId, name: campaign.name, status: campaign.status, mode: campaign.mode, journey, validation: validateJourney(journey) };
}

export async function saveJourney(campaignId: string, journey: Journey, by?: string) {
  const validation = validateJourney(journey);
  if (!validation.ok) return { ok: false as const, errors: validation.errors };
  const campaign = await prisma.campaign.update({
    where: { id: campaignId }, data: { journey: journey as any }, select: { id: true, name: true },
  }).catch(() => null);
  if (!campaign) return { ok: false as const, errors: [{ stepId: null, field: "campaign", message: "الحملة غير موجودة" }] };
  await logOperation({
    tool: "journey.save", source: "ui",
    summary: `${by ?? "مستخدم"} حفظ مسار «${campaign.name}»: ${(journey.steps ?? []).length} خطوة (${journey.enabled ? "مفعّل" : "متوقف"})`,
  }).catch(() => {});
  return { ok: true as const, journey };
}

async function mutateSteps(campaignId: string, mutate: (steps: JourneyStep[]) => JourneyStep[], by?: string) {
  const current = await getCampaignJourney(campaignId);
  if (!current) return { ok: false as const, errors: [{ stepId: null, field: "campaign", message: "الحملة غير موجودة" }] };
  const journey: Journey = { enabled: current.journey.enabled, steps: mutate([...(current.journey.steps ?? [])]) };
  return saveJourney(campaignId, journey, by);
}

export function addJourneyStep(campaignId: string, step: JourneyStep, index?: number, by?: string) {
  return mutateSteps(campaignId, (steps) => {
    const at = index === undefined ? steps.length : Math.max(0, Math.min(steps.length, index));
    steps.splice(at, 0, step);
    return steps;
  }, by);
}

export function removeJourneyStep(campaignId: string, stepId: string, by?: string) {
  return mutateSteps(campaignId, (steps) => steps.filter((s) => s.id !== stepId), by);
}

export function reorderJourneyStep(campaignId: string, stepId: string, toIndex: number, by?: string) {
  return mutateSteps(campaignId, (steps) => reorderSteps(steps, stepId, toIndex), by);
}

export function updateJourneyStep(campaignId: string, stepId: string, patch: Partial<JourneyStep>, by?: string) {
  return mutateSteps(campaignId, (steps) => steps.map((s) => (s.id === stepId ? { ...s, ...patch, id: s.id } : s)), by);
}

/** Simulate a hypothetical company (pure) against the saved or draft journey. */
export async function simulateCampaignJourney(
  campaignId: string, events: JourneySimulationEvent[], draft?: Journey,
) {
  const journey = draft ?? (await getCampaignJourney(campaignId))?.journey;
  if (!journey) return null;
  return { validation: validateJourney(journey), simulation: simulateJourney(journey, events) };
}
