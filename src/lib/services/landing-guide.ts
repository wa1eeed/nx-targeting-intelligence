import { getSettings, updateSettings } from "./settings";
import type { RuleType } from "./message-guide";

// ── Landing Page Design Guide ────────────────────────────────────────────────
// A structured, versioned, MCP-enforced rules engine for how Claude designs & writes
// NX landing pages (native, hosted at /landing/<slug>). Same engine shape as the
// Message Writing Guide, minus channels (one scope). Stored in Setting.landingGuidelines;
// the read-receipt lives in Setting.mcpSettings (landingGuideReadVersion/At).

export type LandingRule = { id: string; text: string; type: RuleType; enabled: boolean };
export type LandingSection = { id: string; title: string; intro?: string; rules: LandingRule[] };
export type LandingGuideVersion = { version: number; savedAt: string; savedBy?: string; snapshot: { intro: string; sections: LandingSection[] } };

export type LandingGuide = {
  version: number;
  intro: string;
  sections: LandingSection[];
  enforceRead: boolean;
  readValidityHours: number;
  history: LandingGuideVersion[];
  updatedAt?: string;
  updatedBy?: string;
};

const rid = () => Math.random().toString(36).slice(2, 9);

/** Built-in starting guide — NX's landing-page conventions, truth-only + AEO/SEO. */
export function defaultLandingGuide(): LandingGuide {
  const S = (title: string, intro: string, rules: [string, RuleType][]): LandingSection => ({
    id: rid(),
    title,
    intro,
    rules: rules.map(([text, type]) => ({ id: rid(), text, type, enabled: true })),
  });
  return {
    version: 0,
    intro: "هذا الدليل هو المرجع الوحيد لتصميم وكتابة صفحات هبوط شركتنا. اقرأه قبل إنشاء أو تعديل أي صفحة، والتزم بالإلزامي، وطبّق الموصى به إلا لسبب تذكره، ولا تفعل الممنوع أبداً.",
    enforceRead: true,
    readValidityHours: 24,
    history: [],
    sections: [
      S("البنية والعناصر", "ما الذي تحتويه كل صفحة هبوط.", [
        ["عنوان رئيسي واضح يوضّح القيمة خلال ثوانٍ، يليه سطر فرعي داعم.", "mandatory"],
        ["دعوة واحدة أساسية للفعل (CTA) بارزة ومكرّرة في الأعلى والأسفل.", "mandatory"],
        ["قسم «كيف يعمل» أو الفوائد في 3 إلى 5 نقاط موجزة.", "recommended"],
        ["نموذج تواصل/طلب قصير يطلب الحد الأدنى من الحقول.", "recommended"],
      ]),
      S("المحتوى والمصداقية", "ما يُكتب وما يُمنع.", [
        ["كل رقم أو ادعاء أو شهادة يجب أن يكون صحيحاً وموثّقاً — لا مبالغات.", "mandatory"],
        ["اكتب بصيغة الجمع الرسمية ونبرة مهنية سعودية طبيعية بلا شرطات طويلة.", "mandatory"],
        ["لا تخترع أرقاماً أو شعارات عملاء أو جوائز غير حقيقية.", "forbidden"],
        ["لا تنسخ نصوصاً من مواقع أخرى.", "forbidden"],
      ]),
      S("الهوية البصرية", "التصميم المتسق مع هوية شركتنا.", [
        ["التزم بهوية شركتنا البصرية من الإعدادات: ألوانها وخطوط عربية واضحة، RTL.", "mandatory"],
        ["تصميم متجاوب يعمل على 360px كأنه تطبيق جوال.", "mandatory"],
        ["صور عالية الجودة ذات صلة؛ تجنّب الصور النمطية المبتذلة.", "recommended"],
      ]),
      S("SEO / AEO / GEO", "القابلية للاكتشاف.", [
        ["عنوان صفحة ووصف ميتا فريدان ودقيقان لكل صفحة.", "mandatory"],
        ["أضف JSON-LD مناسب (Organization/Service/FAQ) عند توفّر البيانات.", "recommended"],
        ["بنية عناوين هرمية (h1 ثم h2) ونص بديل للصور.", "recommended"],
      ]),
      S("الأداء والتتبّع", "السرعة والقياس.", [
        ["صفحة خفيفة سريعة التحميل؛ تجنّب السكربتات الثقيلة.", "mandatory"],
        ["اربط الصفحة بحملة ووسوم تتبّع (UTM) ليُنسَب الزوّار والعملاء.", "recommended"],
      ]),
    ],
  };
}

function isStructured(w: any): boolean {
  return w && typeof w === "object" && Array.isArray(w.sections);
}

export async function getLandingGuide(): Promise<LandingGuide> {
  const s = await getSettings();
  const w = (s as any).landingGuidelines;
  if (!isStructured(w)) return defaultLandingGuide();
  const def = defaultLandingGuide();
  return {
    version: Number(w.version || 0),
    intro: String(w.intro ?? def.intro),
    sections: (w.sections as LandingSection[]) ?? def.sections,
    enforceRead: w.enforceRead !== false,
    readValidityHours: Number(w.readValidityHours || 24),
    history: Array.isArray(w.history) ? (w.history as LandingGuideVersion[]) : [],
    updatedAt: w.updatedAt,
    updatedBy: w.updatedBy,
  };
}

export async function saveLandingGuide(
  input: { intro: string; sections: LandingSection[]; enforceRead: boolean; readValidityHours: number },
  by?: string,
): Promise<LandingGuide> {
  const cur = await getLandingGuide();
  const history: LandingGuideVersion[] = [
    { version: cur.version, savedAt: cur.updatedAt ?? new Date().toISOString(), savedBy: cur.updatedBy, snapshot: { intro: cur.intro, sections: cur.sections } },
    ...cur.history,
  ].slice(0, 50);
  const next: LandingGuide = {
    version: (cur.version || 0) + 1,
    intro: input.intro,
    sections: input.sections,
    enforceRead: input.enforceRead,
    readValidityHours: Math.min(168, Math.max(1, Math.round(input.readValidityHours) || 24)),
    history,
    updatedAt: new Date().toISOString(),
    updatedBy: by,
  };
  await updateSettings({ landingGuidelines: next as any });
  return next;
}

export async function restoreLandingGuideVersion(version: number, by?: string): Promise<LandingGuide> {
  const cur = await getLandingGuide();
  const target = cur.history.find((h) => h.version === version);
  if (!target) return cur;
  return saveLandingGuide({ intro: target.snapshot.intro, sections: target.snapshot.sections, enforceRead: cur.enforceRead, readValidityHours: cur.readValidityHours }, by);
}

/** Compile the enabled rules into the text Claude reads, grouped by type. */
export function compileLandingGuide(guide: LandingGuide): string {
  const byType: Record<RuleType, string[]> = { mandatory: [], recommended: [], forbidden: [] };
  for (const sec of guide.sections) for (const r of sec.rules) {
    if (!r.enabled || !r.text.trim()) continue;
    byType[r.type].push(`- ${r.text.trim()}  (${sec.title})`);
  }
  const parts: string[] = [`# دليل تصميم صفحات هبوط شركتنا — الإصدار ${guide.version} (اقرأه كاملاً قبل أي صفحة)`];
  if (guide.intro.trim()) parts.push(guide.intro.trim());
  if (byType.mandatory.length) parts.push(`## إلزامي (طبّقه في كل صفحة)\n${byType.mandatory.join("\n")}`);
  if (byType.recommended.length) parts.push(`## موصى به (طبّقه إلا لسبب تذكره)\n${byType.recommended.join("\n")}`);
  if (byType.forbidden.length) parts.push(`## ممنوع (لا تفعله أبداً)\n${byType.forbidden.join("\n")}`);
  return parts.join("\n\n");
}

/** Composed guide text for MCP (currently just the compiled guide + version). */
export async function getLandingGuidelines(): Promise<{ text: string; version: number }> {
  const g = await getLandingGuide();
  return { text: compileLandingGuide(g), version: g.version };
}

export function landingGuideCounts(guide: LandingGuide): Record<RuleType, number> {
  const out: Record<RuleType, number> = { mandatory: 0, recommended: 0, forbidden: 0 };
  for (const s of guide.sections) for (const r of s.rules) if (r.enabled) out[r.type]++;
  return out;
}

// ── MCP read-gating ──────────────────────────────────────────────────────────
export async function recordLandingGuideRead(version: number): Promise<void> {
  const s = await getSettings();
  const m = ((s as any).mcpSettings as Record<string, unknown>) || {};
  await updateSettings({ mcpSettings: { ...m, landingGuideReadVersion: version, landingGuideReadAt: new Date().toISOString() } as any });
}

export async function checkLandingGuideRead(): Promise<{ ok: true } | { ok: false; error: string; message: string }> {
  const guide = await getLandingGuide();
  if (!guide.enforceRead) return { ok: true };
  const s = await getSettings();
  const m = ((s as any).mcpSettings as Record<string, unknown>) || {};
  const rv = m.landingGuideReadVersion as number | undefined;
  const ra = m.landingGuideReadAt as string | undefined;
  const fresh = rv === guide.version && ra != null && Date.now() - new Date(ra).getTime() < guide.readValidityHours * 3600 * 1000;
  if (fresh) return { ok: true };
  return {
    ok: false,
    error: "read_landing_guide_first",
    message: `اقرأ get_landing_guide (الإصدار ${guide.version}) أولاً — دليل تصميم صفحات العرض مُلزِم قبل إنشاء أو نشر أي صفحة.`,
  };
}
