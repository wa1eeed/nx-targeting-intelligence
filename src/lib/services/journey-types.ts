// Journey shape types, split out so pure logic (validation/simulation)
// can import them without pulling the engine.

export type JourneyTriggerOn = "clicked" | "opened" | "no_open" | "no_reply";
export type JourneyChannel = "email" | "call" | "whatsapp" | "linkedin";
export const JOURNEY_CHANNEL_LABEL: Record<JourneyChannel, string> = {
  email: "بريد", call: "مهمة اتصال", whatsapp: "واتساب (مسودة ومهمة)", linkedin: "مهمة LinkedIn",
};
export type JourneyStep = {
  id: string;
  name?: string;
  // Multichannel step (2026-12-29): email sends/queues as before; call,
  // whatsapp and linkedin NEVER auto-send — they create one follow-up task
  // with a ready script/draft for the owner. Default email (legacy steps).
  channel?: JourneyChannel;
  // WhatsApp provider step (owner 2026-12-29): manual task + wa.me by
  // default; provider sending only when WhatsApp settings enable it, with
  // explicit opt-in and an approved template outside the 24h window.
  whatsappTemplateName?: string;
  whatsappTemplateLanguage?: string;
  // A/B test on this step, OFF unless enabled here. Deterministic per
  // opportunity; variant B swaps subject/body; judged on reply then click.
  abTest?: { enabled?: boolean; splitPercentB?: number; subjectB?: string; bodyB?: string };
  // afterDays: threshold for time triggers (no_open/no_reply).
  trigger: { on: JourneyTriggerOn; afterDays?: number };
  // delayMinutes: wait this long AFTER an event trigger (opened/clicked) before
  // sending. 0 = immediate (sent straight from the webhook). > 0 schedules a
  // JourneyAction the internal worker fires at the due time.
  delayMinutes?: number;
  action: "auto_send" | "queue";
  subject?: string;
  body?: string;
  inheritAssets?: boolean;
};
export type Journey = { enabled?: boolean; steps?: JourneyStep[] };

