import { effectiveEmailAssets } from "./emails";
import { applyMergeTags, mergeContextFromEmail } from "@/lib/merge-tags";
import type { EmailSignature } from "./settings";

export type WaMedia = { label: string; url: string; kind: "image" | "video" | "file" };
export type WhatsappDraft = { text: string; media: WaMedia[]; sourceSubject?: string | null };

/** HTML → WhatsApp-friendly plain text: keep line breaks, drop tags/entities. */
function htmlToText(html: string): string {
  return (html || "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .trim();
}

/**
 * Build a WhatsApp-ready version of an opportunity's outreach: take its most
 * relevant outbound email, resolve its merge tags, convert to plain WhatsApp
 * text, and collect its media/attachment links. wa.me carries text only, so
 * media is surfaced as links (and listed for manual attach).
 */
export function buildWhatsappDraft(opts: {
  emails: any[];
  company?: any;
  need?: string | null;
  product?: string | null;
  signature?: EmailSignature;
}): WhatsappDraft {
  const companyName = opts.company?.nameAr || opts.company?.nameEn || "";
  const greeting = `مرحباً${companyName ? ` ${companyName}` : ""}،`;
  const team = opts.signature?.team || "فريق NX Solutions";

  // Prefer the latest outbound email that has a body (draft or sent).
  const outbound = (opts.emails || [])
    .filter((e) => e.direction === "Outbound" && (e.body || "").trim())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const src = outbound[0];

  const ctx = src
    ? mergeContextFromEmail({ company: opts.company, opportunity: { need: opts.need } }, { brand: opts.signature?.brand, sender: team })
    : { company: companyName, need: opts.need };

  const media: WaMedia[] = [];
  if (src) {
    const assets = effectiveEmailAssets(src);
    for (const m of assets.media) media.push({ label: m.caption || (m.type === "video" ? "فيديو" : "صورة"), url: m.url, kind: m.type });
    for (const a of assets.attachments) media.push({ label: a.filename, url: a.url, kind: "file" });
  }

  let body: string;
  if (src) {
    const plain = htmlToText(applyMergeTags(src.body, ctx));
    // Trim very long bodies for WhatsApp.
    const trimmed = plain.length > 650 ? plain.slice(0, 640).replace(/\s+\S*$/, "") + "…" : plain;
    body = `${greeting}\n\n${trimmed}`;
  } else {
    const line = opts.product ? ` نوفّر ${opts.product}.` : opts.need ? ` بخصوص ${opts.need}.` : "";
    body = `${greeting} معكم ${team}.${line} هل يناسبكم التعرّف على التفاصيل؟`;
  }

  // Append media links (wa.me can't attach files; the links stay tappable).
  if (media.length) {
    body += `\n\n` + media.map((m) => `${m.label}: ${m.url}`).join("\n");
  }
  body += `\n\n${team}`;

  return { text: body, media, sourceSubject: src ? applyMergeTags(src.subject, ctx) : null };
}

// ---------------------------------------------------------------------------
// Tone variants — the same outreach in three WhatsApp tones the manager can
// switch between with one tap (then still edit freely). No persistence / no
// model change: variants are derived from the opportunity + its latest email.
// ---------------------------------------------------------------------------

export type WaTone = "email" | "intro" | "followup";
export type WhatsappVariant = { tone: WaTone; label: string; text: string };
export type WhatsappVariants = {
  variants: WhatsappVariant[];
  media: WaMedia[];
  sourceSubject: string | null;
};

export function buildWhatsappVariants(opts: {
  emails: any[];
  company?: any;
  need?: string | null;
  product?: string | null;
  signature?: EmailSignature;
}): WhatsappVariants {
  const companyName = opts.company?.nameAr || opts.company?.nameEn || "";
  const greeting = `مرحباً${companyName ? ` ${companyName}` : ""}،`;
  const team = opts.signature?.team || "فريق NX Solutions";
  const subject = (opts.product || opts.need || "").trim();

  // The full "from the email" tone reuses buildWhatsappDraft (media included).
  const fromEmail = buildWhatsappDraft(opts);
  const mediaLinks = fromEmail.media.length
    ? `\n\n` + fromEmail.media.map((m) => `${m.label}: ${m.url}`).join("\n")
    : "";

  // Short intro: greeting + one-line value + CTA.
  const valueLine = opts.product
    ? `نحن في ${team} نوفّر ${opts.product}`
    : opts.need
      ? `نتواصل معكم بخصوص ${opts.need}`
      : `نتواصل معكم من ${team}`;
  const intro = `${greeting} ${valueLine}. هل يناسبكم التعرّف على التفاصيل في مكالمة قصيرة؟${mediaLinks}\n\n${team}`;

  // Follow-up: a light nudge that references the earlier message.
  const followupTopic = subject ? ` بخصوص ${subject}` : "";
  const followup = `${greeting} نتابع معكم رسالتنا السابقة${followupTopic}. هل كان لديكم فرصة لإلقاء نظرة؟ يسعدنا الإجابة عن أي استفسار.${mediaLinks}\n\n${team}`;

  return {
    media: fromEmail.media,
    sourceSubject: fromEmail.sourceSubject ?? null,
    variants: [
      { tone: "email", label: "من رسالة الإيميل", text: fromEmail.text },
      { tone: "intro", label: "تعريف مختصر", text: intro },
      { tone: "followup", label: "متابعة", text: followup },
    ],
  };
}
