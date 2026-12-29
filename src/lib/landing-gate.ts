// Wave 6 landing publish gate + public-page guards (pure, tested).
// A draft seeded from the starter template must never go public verbatim:
// placeholder copy, the template's fixed WhatsApp number, or empty content
// block publishing until Claude/the owner replaces them with real content.

/** Starter-template placeholder phrases (from landing-template.ts). */
export const LANDING_PLACEHOLDERS = [
  "اكتب هنا جملة واحدة تلخّص القيمة",
  "استبدل هذه النقاط بفوائد حقيقية",
  "الفائدة الأولى",
  "الفائدة الثانية",
  "الفائدة الثالثة",
  "وصف موجز للفائدة",
  "وصف موجز لميزة",
  "وصف موجز لما يميّز",
  "دعوة واضحة لخطوة واحدة",
  "عنوان الصفحة",
  "lorem ipsum",
  "{{",
  "TODO",
] as const;

/** The WhatsApp number baked into the starter template. Publishing a page
 *  that still points at it would send prospects to a number nobody chose
 *  for this page, so it blocks until replaced/confirmed in real content. */
export const TEMPLATE_WHATSAPP = "966570009449";

export type LandingGateResult = { ok: boolean; blockers: string[] };

export function landingPublishGate(page: {
  title?: string | null;
  html?: string | null;
}): LandingGateResult {
  const blockers: string[] = [];
  const html = (page.html ?? "").trim();
  const text = html.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!html || text.length < 40) blockers.push("المحتوى فارغ أو قصير جداً — صمّم الصفحة أولاً (اطلب من Claude عبر زر نسخ الطلب).");
  const hits = LANDING_PLACEHOLDERS.filter((p) => html.includes(p));
  if (hits.length) blockers.push(`المحتوى ما زال قالباً تجريبياً (نص نائب: «${hits[0]}»${hits.length > 1 ? ` +${hits.length - 1}` : ""}) — استبدله بمحتوى حقيقي قبل النشر.`);
  if (html.includes(TEMPLATE_WHATSAPP)) blockers.push("رابط واتساب ما زال رقم القالب الافتراضي — ضع رقم التواصل الصحيح لهذه الصفحة قبل النشر.");
  if (!(page.title ?? "").trim()) blockers.push("عنوان الصفحة فارغ.");
  return { ok: blockers.length === 0, blockers };
}

/** Copy-ready request for Claude (MCP) that carries the page id + slug. */
export function claudeLandingRequest(page: { id: string; slug: string; title: string; campaignId?: string | null }): string {
  return [
    `صمّم/حدّث صفحة الهبوط «${page.title}» في منصة iSales عبر MCP.`,
    `معرف الصفحة: ${page.id}`,
    `الرابط: /landing/${page.slug}`,
    page.campaignId ? `معرف الحملة المرتبطة: ${page.campaignId}` : "غير مرتبطة بحملة.",
    "اقرأ دليل تصميم صفحات العرض أولاً، واكتب محتوى حقيقياً موثّقاً بلا نص نائب وبلا رقم واتساب افتراضي، واملأ seoTitle وseoDescription، واتركها مسودة لمراجعتي قبل النشر.",
  ].join("\n");
}

// ── View counting: dedupe + bot guard ──────────────────────────────────────
const BOT_UA = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord|slack|preview|headless|lighthouse|pingdom|uptime|curl|wget|python-requests|axios|node-fetch/i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || !ua.trim()) return true; // no UA = not a real browser visit
  return BOT_UA.test(ua);
}

/** Count a view at most once per visitor per page per window (cookie stamp). */
export function shouldCountView(opts: {
  userAgent?: string | null;
  lastCountedAt?: number | null; // epoch ms from cookie
  now?: number;
  windowMs?: number;
}): boolean {
  if (isBotUserAgent(opts.userAgent)) return false;
  const now = opts.now ?? Date.now();
  const windowMs = opts.windowMs ?? 6 * 3600 * 1000;
  if (opts.lastCountedAt && now - opts.lastCountedAt < windowMs) return false;
  return true;
}

// ── Lead capture validation ────────────────────────────────────────────────
export type LeadInput = { name: string; email?: string; phone?: string; message?: string; honeypot?: string; consent?: boolean; utm?: Record<string, string> };
export type LeadValidation = { ok: true; lead: { name: string; email: string | null; phone: string | null; message: string | null } } | { ok: false; error: string };

export function validateLead(input: LeadInput): LeadValidation {
  if ((input.honeypot ?? "").trim()) return { ok: false, error: "spam" }; // bot filled the hidden field
  const name = (input.name ?? "").trim().slice(0, 120);
  const email = (input.email ?? "").trim().toLowerCase().slice(0, 200);
  const phone = (input.phone ?? "").replace(/[^\d+]/g, "").slice(0, 20);
  const message = (input.message ?? "").trim().slice(0, 2000);
  if (name.length < 2) return { ok: false, error: "اكتب الاسم." };
  if (!email && phone.replace(/\D/g, "").length < 9) return { ok: false, error: "اكتب بريداً إلكترونياً أو رقم جوال صحيحاً للتواصل." };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "البريد الإلكتروني غير صحيح." };
  return { ok: true, lead: { name, email: email || null, phone: phone || null, message: message || null } };
}

/** First image in the stored HTML = admin thumbnail / OG fallback. */
export function landingThumbnail(html: string | null | undefined): string | null {
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(html ?? "");
  return m ? m[1] : null;
}
