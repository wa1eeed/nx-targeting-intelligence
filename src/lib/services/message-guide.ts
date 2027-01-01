import { getSettings, updateSettings } from "./settings";

// ── Message Writing Guide ────────────────────────────────────────────────────
// A structured, versioned, MCP-enforced rules engine that guides Claude on how to
// write campaign email & WhatsApp messages — modelled on NX Admin Hub's landing
// design guide. Stored in Setting.writingGuidelines (JSON). The read-receipt (which
// version Claude last read, and when) lives in Setting.mcpSettings.

export type RuleType = "mandatory" | "recommended" | "forbidden";
export type GuideChannel = "all" | "email" | "whatsapp";

export type GuideRule = { id: string; text: string; type: RuleType; enabled: boolean };
export type GuideSection = { id: string; title: string; intro?: string; channel: GuideChannel; rules: GuideRule[] };
export type GuideVersion = { version: number; savedAt: string; savedBy?: string; snapshot: { intro: string; sections: GuideSection[] } };

export type MessageGuide = {
  version: number;
  intro: string;
  sections: GuideSection[];
  enforceRead: boolean;
  readValidityHours: number;
  history: GuideVersion[];
  updatedAt?: string;
  updatedBy?: string;
};

export const RULE_TYPE_LABEL: Record<RuleType, string> = {
  mandatory: "إلزامي",
  recommended: "موصى به",
  forbidden: "ممنوع",
};
export const CHANNEL_LABEL: Record<GuideChannel, string> = {
  all: "كل القنوات",
  email: "البريد",
  whatsapp: "الواتساب",
};

const rid = () => Math.random().toString(36).slice(2, 9);

/** The built-in starting guide (NX's known message conventions), used until the
 *  founder edits it — mirrors NX Admin Hub's "النسخة الأصلية المدمجة". */
export function defaultMessageGuide(): MessageGuide {
  const S = (title: string, intro: string, channel: GuideChannel, rules: [string, RuleType][]): GuideSection => ({
    id: rid(),
    title,
    intro,
    channel,
    rules: rules.map(([text, type]) => ({ id: rid(), text, type, enabled: true })),
  });
  return {
    version: 0,
    intro: "هذي قواعد الرسائل والإرسال، المرجع الوحيد لصياغة رسائل حملات شركتنا. تقرؤها قبل كتابة أي مسودة، وتلتزم بالإلزامي، وتطبّق الموصى به إلا لسبب تذكره، ولا تفعل الممنوع أبداً.",
    enforceRead: true,
    readValidityHours: 24,
    history: [],
    sections: [
      S("الهوية والنبرة", "من نحن وكيف نخاطب العميل.", "all", [
        ["اكتب بصيغة الجمع الرسمية (شركتكم/لديكم)، لا بضمير المفرد (شركتك).", "mandatory"],
        ["نبرة مهنية واثقة وموجزة — بلا مبالغة ولا كلمات تسويقية مستهلكة.", "mandatory"],
        ["ابدأ بتحيّة مناسبة، واختم بدعوة واضحة لخطوة واحدة.", "mandatory"],
        ["لا تذكر اسم المؤسس في أي رسالة.", "forbidden"],
        ["لا تستخدم الشرطة الطويلة (—) في النص العربي.", "forbidden"],
      ]),
      S("البنية والتنسيق", "كيف تُرتَّب الرسالة.", "all", [
        ["فقرات قصيرة يفصل بينها سطر فارغ؛ المنصة تحوّل الأسطر إلى فقرات تلقائياً.", "mandatory"],
        ["لا تكتب توقيعاً أو خاتمة (اسم/هاتف/بريد/شعار) في نص الرسالة — المنصة تضيف توقيعاً موحّداً.", "forbidden"],
        ["اجعل الرسالة قابلة للمسح في ثوانٍ: جملة افتتاحية واضحة ثم القيمة ثم الدعوة.", "recommended"],
      ]),
      S("التخصيص والمصداقية", "اربط الرسالة بوضع العميل المحتمل الفعلي.", "all", [
        ["خصّص سطراً واحداً على الأقل بإشارة محددة وموثّقة عن نشاط العميل المحتمل.", "mandatory"],
        ["لا تذكر أرقاماً أو ادعاءات غير مؤكّدة عن العميل.", "forbidden"],
        ["كل ادعاء عن وضع العميل المحتمل يلزمه مصدر دليل برابط وتاريخ في مصادر العميل المحتمل قبل الكتابة. ادعاء «لا موقع رسمي» ممنوع إلا بعد فحص نطاق العميل المحتمل والبحث عنه وتسجيل فحص موقع موثق بتاريخ؛ غياب الموقع من ملف مقاول أو حقل فارغ ليس دليلاً، وبريد على نطاق عميل محتمل يعني افحص ذلك النطاق أولاً. عيب موقع (تحت الإنشاء/عدادات صفرية/كود خام) يلزمه دليل من موقع العميل المحتمل نفسه. بوابة المنصة ترفض الاعتماد والإرسال دون ذلك.", "mandatory"],
      ]),
      S("صيغة البريد", "قواعد خاصة برسائل البريد.", "email", [
        ["عنوان (subject) واضح ومحدّد يعكس القيمة، بلا تهويل.", "mandatory"],
        ["إن احتجت رابطاً فاجعله واضحاً ومبرّراً (تتبّع النقر يعتمد عليه).", "recommended"],
        ["لا تذكر أسعاراً صريحة إلا إن سمحت تعليمات الحملة بذلك.", "forbidden"],
      ]),
      S("نهج الحملة المعتمد من المالك", "النهج التسويقي الذي اعتمده المالك 2026-12-26، يطبق على كل حملة ما لم تخالفه تعليمات الحملة صراحة.", "email", [
        ["ابدأ بوضع العميل الفعلي الموثق من موقعه أو سجل رسمي: مشكلته الحالية في موقعه أو نشاطه التجاري، بأرقام وأسماء محددة، حتى يعرف أننا فاهمون وضعه لا نراسل الجميع بنفس النص.", "mandatory"],
        ["ثم مشهد كلفة المشكلة في يوم عمله: من ينتظر ومن يذهب لمنافس وأين تضيع الساعات، بأسلوب لبق لا يحرج العميل ولا يهاجم موقعه.", "mandatory"],
        ["ثم الحل المناسب لوضعه تحديداً بثلاث أو أربع نقاط بلغة النتيجة لا المواصفات.", "mandatory"],
        ["النص العربي كاملاً أولاً ثم النسخة الإنجليزية كاملة بنفس المحتوى، لهجة سعودية موحدة بصيغة الجمع في العربية، بلا فصحى جامدة وبلا تنوين.", "mandatory"],
        ["صورة واحدة تناسب نشاط العميل المحتمل تحديداً؛ نشاط جديد بلا صورة يعني صورة جديدة تعرض على المالك قبل الإرسال، ولا تفرض صورة نشاط آخر.", "mandatory"],
        ["رابط التفاصيل بكود تتبع UTM خاص بالحملة، حتى يقاس الفتح والنقر ومصدر كل طلب.", "mandatory"],
        ["تنبيهات الامتثال وفرص المناقصات والشراء المباشر فقرتان مستقلتان تماماً، لا تربطهما في خطاف واحد.", "mandatory"],
        ["لا سعر في رسالة الاستهداف الأولى إلا إن سمحت تعليمات الحملة صراحة.", "mandatory"],
        ["العنوان يذكر تفصيلاً من العميل المحتمل نفسه بصيغة عربي | English، ودعوة مراجعة مجانية قصيرة بتمرين يخصهم.", "recommended"],
        ["قبل الكتابة اقرأ عدداً كافياً من رسائل الحملة المرسلة سابقاً في المنصة لتفهم الأسلوب والنمط، ولا تخمن بريداً أو رقماً أو ادعاء عن العميل.", "mandatory"],
      ]),
      S("تنسيق الرسالة واختصارها", "اعتمدها المالك 2026-12-28: اتجاه كل لغة، فاصل، زر رابط، ونص مختصر مباشر.", "email", [
        ["العربي كامل أولاً من اليمين لليسار، ثم الإنجليزي كامل من اليسار لليمين، وبينهما خط فاصل. المنصة ترندر الاتجاه والفاصل تلقائياً من فقرات النص، فاكتب فقرات منفصلة بسطر فارغ ولا تخلط اللغتين في فقرة واحدة.", "mandatory"],
        ["الجملة قبل الرابط حرفياً: «إذا حبيتوا الإطلاع على التفاصيل:» وبالإنجليزي “If you would like to view the details:”. الرابط في سطر مستقل وحده داخل فقرة الدعوة؛ المنصة تعرضه زراً «شاهد المميزات و التفاصيل / View features and details» ولا تعرض الرابط الخام. لا تلصق الرابط داخل جملة.", "mandatory"],
        ["اختصر الرسالة: مقدمة مخصصة قصيرة ثم نص تسويقي ثابت مختصر وواضح ومباشر، بلا حشو وبلا تكرار. الوضوح والمعايير تبقى، والطول ينقص.", "mandatory"],
        ["جملة الموقع حرفياً: «نوفر موقع إلكتروني رسمي مدمج مع النظام و لوحة التحكم الذكية». وبالإنجليزي: “We provide an official website integrated with the system and the smart dashboard.”", "mandatory"],
        ["الخاتمة الثابتة حرفياً: «ويسعدنا مكالمة قصيرة لإستعراض التفاصيل. شاكرين وقتكم، ونتشرف بخدمتكم». وبالإنجليزي: “We would be glad to have a short call to walk through the details. Thank you for your time; it would be a pleasure to serve you.”", "mandatory"],
      ]),
      S("رحلة الرسائل", "كل خطوة بزاوية مختلفة، لا تكرار.", "email", [
        ["ثلاث رسائل كحد أقصى للعميل المحتمل الواحد: الأولى، ومتابعة وحدة بعد 3 إلى 4 أيام بزاوية مختلفة تماماً، وختامية لبقة بعد 10 إلى 14 يوماً مع خيار توقف صريح. لا رسالة رابعة.", "mandatory"],
        ["من ضغط الرابط يستاهل متابعة مخصصة تخص ما نقر عليه، لكن في صباح يوم العمل اللي بعده، مو بعد ساعتين، حتى ما تبين مراقبة آلية. هذي المتابعة تحل محل متابعة اليوم 3-4، ما تنضاف فوقها.", "mandatory"],
        ["الرد أو الارتداد أو الشكوى أو إلغاء الاشتراك يوقف الرحلة فوراً، ولا خطوة تطلق مرتين لنفس العميل المحتمل.", "mandatory"],
      ]),
      S("صيغة الرسالة والاستهداف — معتمدة 2026-12-30", "اعتمدها المالك بعد مراجعة أرقام الإرسال: ألم واحد وسؤال سهل وجودة قبل الكمية.", "email", [
        ["الرسالة الأولى قصيرة وبألم واحد فقط يناسب نشاط العميل المحتمل ووضعه الموثق، وسؤال واحد سهل يجاوب عليه بكلمة أو جملة. ممنوع سرد كل مميزات Business Hub في الرسالة الأولى؛ بقية المميزات في صفحة التفاصيل والمتابعات، كل متابعة بزاوية وحدة.", "mandatory"],
        ["الدعوة الأولى سؤال يفتح محادثة، مثل: طلباتكم تجيكم أكثر من واتساب ولا من الموقع؟ لا تجعل الدعوة الوحيدة مشاهدة صفحة أو مكالمة بيع.", "mandatory"],
        ["العربي والإنجليزي كلاهما قصير؛ التكرار بلغتين ما يبرر رسالة طويلة. العنوان يذكر تفصيلاً من العميل المحتمل أو ألمه، لا تعريفاً عاماً بالمنتج.", "mandatory"],
        ["الاستهداف جودة قبل كمية: بريد رسمي منشور وموثق وفحص قائمة المنع قبل الاعتماد، وأولوية للفروع المتعددة والمشاريع النشطة والحضور الرقمي الضعيف الموثق. المنشأة متناهية الصغر بلا نشاط ظاهر آخر الأولوية.", "mandatory"],
        ["نجاح الإرسال يقاس بالردود والنقرات وإلغاء الاشتراك الحقيقي، لا بعدد المرسل ولا بالفتح وحده.", "mandatory"],
      ]),
      S("قبل الإطلاق وبعده — تعليمات 2027-01-01", "نقد صيغة 2026-12-30 بعد 657 رسالة: رد مهذب واحد وصفر اجتماعات. الصياغة ما كانت المشكلة الأولى؛ القياس والإثبات والعرض كانوا.", "email", [
        ["البريد الرسمي المنشور للجهة مقبول كما هو، عاماً كان أو لقسم أو شخص؛ أغلب الجهات تنشر بريداً عاماً وهو يصل لشخص فيها. لا بوابة ولا شرط على نوع البريد (قرار المالك 2027-01-01).", "mandatory"],
        ["عرض واحد وألم واحد ودعوة وحدة خفيفة في الرسالة الأولى: سؤال يجاوب بكلمة أو جملة. زر التفاصيل والمكالمة والرد ثلاث دعوات متنافسة؛ اختر وحدة أساسية وخلي الباقي ثانوي بصرياً.", "mandatory"],
        ["عنصر إثبات واحد محدد وموثق (نتيجة، رقم، عميل بموافقته) أو تصريح صريح في تعليمات الحملة إنه ما فيه إثبات بعد. ممنوع إثبات مخترع أو أرقام بلا مصدر.", "mandatory"],
        ["التخصيص تفصيل واحد موثق عن العميل نفسه يغير معنى الرسالة، مو اسم العميل المحتمل ونشاطه بس. إذا ما عندك تفصيل موثق، الرسالة قالب بثوب مخصص — صرح بذلك ولا تدعي تخصيص.", "mandatory"],
        ["العربي والإنجليزي معاً يضاعفان الطول: كل نسخة أقصر ما يمكن، والعنوان بلا حشو لغتين إذا كان يطول عن شاشة الجوال. الطول الكلي عبء على القارئ وعلى الوصول.", "mandatory"],
        ["الصورة عبء وصول قبل ما تكون زينة: صورة وحدة خفيفة، ونص الرسالة يفهم كامل بدونها لأن كثير عملاء يمنعون الصور. لا معلومة جوهرية داخل الصورة بس.", "mandatory"],
        ["قبل التوسع افحص صحة قياس الفتح وقائمة المنع والارتداد المتوقع من التاريخ. 50 واصلة بلا فتح واحد آخر 48 ساعة يعني قياس الفتح مشكوك: لا تبني خطوات عدم فتح ولا تحكم على عنوان.", "mandatory"],
        ["معايير إيقاف مكتوبة قبل الإطلاق: بعد كم رسالة واصلة، وبأي نسبة رد إيجابي أو اجتماعات لكل 100، توقف أو تغير الشريحة أو العرض. النجاح رد إيجابي واجتماع، مو عدد مرسل ولا فتح.", "mandatory"],
        ["اختبار A/B ما ينحكم عليه قبل عينة كافية لفرق قابل للكشف ودلالة إحصائية؛ لخطوة عدم الفتح احكم بالرد لا بالنقر. عينة صغيرة تقدمها ضجيج.", "mandatory"],
      ]),
      S("التدقيق اللغوي قبل الاعتماد — معتمد 2026-12-30", "اعتمدها المالك بعد ما وصلت رسالة للطابور فيها «شفنا أعجبنا» و«مشروعاً». الدقة في الصياغة شرط قبل الاعتماد، لا بعده.", "all", [
        ["دقق الرسالة كاملة قراءة فعلية، العربي والإنجليزي، قبل الاعتماد: نحو وصياغة واتجاه أرقام ونص في معاينة RTL. الفحص بالأنماط وحده ما يكفي، القراءة الكاملة شرط.", "mandatory"],
        ["ممنوع فعلين أو كلمتين مكررين ورا بعض. «شفنا أعجبنا أن شركتكم» غلط؛ اختر فعلاً واحداً: «شفنا أن شركتكم» أو «أعجبنا أن شركتكم».", "forbidden"],
        ["صفر تنوين في النص العربي كله (اً ٌ ٍ). «250 مشروعاً» غلط وتصير «250 مشروع». بوابة المنصة ترفض الحفظ والاعتماد إذا وجدت تنويناً أو كلمة مكررة، وتسمي الكلمة المخالفة.", "forbidden"],
        ["لهجة سعودية موحدة، كلام إنسان مباشر بلا فصحى جامدة وبلا حشو وبلا صياغة تبين مولدة. عند تعارض أي قاعدة أقدم مع هذي، هذي تقدم.", "mandatory"],
        ["الأرقام والروابط وأسماء العملاء المحتملين بالإنجليزي داخل العربي لازم تقرأ صح في اتجاه RTL؛ عاين شكل الرسالة عند العميل قبل الاعتماد.", "mandatory"],
      ]),
      S("صيغة الواتساب", "قواعد خاصة برسائل الواتساب (للإرسال اليدوي).", "whatsapp", [
        ["رسالة أقصر وأكثر مباشرةً من البريد: 3 إلى 5 أسطر.", "mandatory"],
        ["نبرة ودّية مهنية، وسؤال مباشر عن موعد أو اهتمام في النهاية.", "recommended"],
        ["اختم باسم شركتنا وموقعها من إعدادات التوقيع، دون شعارات أو أسعار.", "recommended"],
      ]),
    ],
  };
}

/** Is this stored object already the structured guide (has sections)? */
function isStructured(w: any): boolean {
  return w && typeof w === "object" && Array.isArray(w.sections);
}

/** The full structured guide for the editor. Seeds the built-in default the first
 *  time (or when only the legacy {general,email,…} text shape is present). */
export async function getMessageGuide(): Promise<MessageGuide> {
  const s = await getSettings();
  const w = (s as any).writingGuidelines;
  if (!isStructured(w)) {
    const def = defaultMessageGuide();
    // Carry any legacy free-text into the intro so nothing is lost.
    if (w && typeof w === "object") {
      const legacy = [w.general, w.email, w.whatsapp, w.call].filter((x: any) => typeof x === "string" && x.trim());
      if (legacy.length) def.intro = `${def.intro}\n\nملاحظات سابقة:\n${legacy.join("\n")}`.trim();
    }
    return def;
  }
  const def = defaultMessageGuide();
  // Owner-approved approach sections (2026-12-26) reach every agent even when
  // the stored guide predates them: append any canonical section the stored
  // guide lacks, in-memory. Saving from the settings editor persists them.
  const stored = (w.sections as GuideSection[]) ?? def.sections;
  const titles = new Set(stored.map((s) => s.title));
  // The journey section is canonical: the 2026-12-30 three-message journey
  // replaces any stored older journey rules instead of sitting beside them.
  const withoutOldJourney = stored.filter((s) => s.title !== "رحلة الرسائل");
  const journey = def.sections.find((s) => s.title === "رحلة الرسائل");
  const sections = [...withoutOldJourney, ...(journey ? [journey] : []), ...def.sections.filter((s) => ["نهج الحملة المعتمد من المالك", "تنسيق الرسالة واختصارها", "صيغة الرسالة والاستهداف — معتمدة 2026-12-30", "قبل الإطلاق وبعده — تعليمات 2027-01-01", "قبل الإطلاق وبعده — دروس 2027-01-01", "التدقيق اللغوي قبل الاعتماد — معتمد 2026-12-30"].includes(s.title) && !titles.has(s.title))];
  return {
    version: Number(w.version || 0),
    intro: String(w.intro ?? def.intro),
    sections,
    enforceRead: w.enforceRead !== false,
    readValidityHours: Number(w.readValidityHours || 24),
    history: Array.isArray(w.history) ? (w.history as GuideVersion[]) : [],
    updatedAt: w.updatedAt,
    updatedBy: w.updatedBy,
  };
}

/** Save the guide: bump the version and push the previous one to history. */
export async function saveMessageGuide(
  input: { intro: string; sections: GuideSection[]; enforceRead: boolean; readValidityHours: number },
  by?: string,
): Promise<MessageGuide> {
  const cur = await getMessageGuide();
  const history: GuideVersion[] = [
    { version: cur.version, savedAt: cur.updatedAt ?? new Date().toISOString(), savedBy: cur.updatedBy, snapshot: { intro: cur.intro, sections: cur.sections } },
    ...cur.history,
  ].slice(0, 50);
  const next: MessageGuide = {
    version: (cur.version || 0) + 1,
    intro: input.intro,
    sections: input.sections,
    enforceRead: input.enforceRead,
    readValidityHours: Math.min(168, Math.max(1, Math.round(input.readValidityHours) || 24)),
    history,
    updatedAt: new Date().toISOString(),
    updatedBy: by,
  };
  await updateSettings({ writingGuidelines: next as any });
  return next;
}

/** Restore a prior version's content as a NEW version (never deletes history). */
export async function restoreMessageGuideVersion(version: number, by?: string): Promise<MessageGuide> {
  const cur = await getMessageGuide();
  const target = cur.history.find((h) => h.version === version);
  if (!target) return cur;
  return saveMessageGuide({ intro: target.snapshot.intro, sections: target.snapshot.sections, enforceRead: cur.enforceRead, readValidityHours: cur.readValidityHours }, by);
}

/** Compile the enabled rules for a channel into the text Claude reads, grouped by
 *  type (mandatory → recommended → forbidden). */
export function compileGuide(guide: MessageGuide, channel?: "email" | "whatsapp" | "call"): string {
  const ch: GuideChannel = channel === "whatsapp" ? "whatsapp" : "email"; // "call" falls back to email formatting rules
  const applies = (s: GuideSection) => s.channel === "all" || s.channel === ch;
  const byType = { mandatory: [] as string[], recommended: [] as string[], forbidden: [] as string[] };
  for (const sec of guide.sections) {
    if (!applies(sec)) continue;
    for (const r of sec.rules) {
      if (!r.enabled || !r.text.trim()) continue;
      byType[r.type].push(`- ${r.text.trim()}  (${sec.title})`);
    }
  }
  const parts: string[] = [`# قواعد الرسائل والإرسال — الإصدار ${guide.version} (اقرأها كاملة قبل أي مسودة)`];
  if (guide.intro.trim()) parts.push(guide.intro.trim());
  if (byType.mandatory.length) parts.push(`## إلزامي (طبّقه في كل رسالة)\n${byType.mandatory.join("\n")}`);
  if (byType.recommended.length) parts.push(`## موصى به (طبّقه إلا لسبب تذكره في formatRationale)\n${byType.recommended.join("\n")}`);
  if (byType.forbidden.length) parts.push(`## ممنوع (لا تفعله أبداً)\n${byType.forbidden.join("\n")}`);
  return parts.join("\n\n");
}

/** Counts for the version card tiles. */
export function guideCounts(guide: MessageGuide): Record<RuleType, number> {
  const out: Record<RuleType, number> = { mandatory: 0, recommended: 0, forbidden: 0 };
  for (const s of guide.sections) for (const r of s.rules) if (r.enabled) out[r.type]++;
  return out;
}

// ── MCP read-gating ──────────────────────────────────────────────────────────
type ReadReceipt = { version?: number; at?: string; campaignHash?: string | null };

async function getReceipts(): Promise<Record<string, ReadReceipt>> {
  const s = await getSettings();
  const m = ((s as any).mcpSettings as Record<string, unknown>) || {};
  const map = (m.guideReadByCampaign as Record<string, ReadReceipt>) || {};
  // Legacy global receipt counts only for campaign-less drafts.
  if (!map.__global && m.guideReadVersion != null) {
    map.__global = { version: m.guideReadVersion as number, at: m.guideReadAt as string };
  }
  return map;
}

/** Record a guide read for one campaign (or __global). Called by
 *  get_writing_guidelines with the campaign it actually served. */
export async function recordGuideRead(version: number, campaignId?: string, campaignHash?: string | null): Promise<void> {
  const s = await getSettings();
  const m = ((s as any).mcpSettings as Record<string, unknown>) || {};
  const map = await getReceipts();
  map[campaignId ?? "__global"] = { version, at: new Date().toISOString(), campaignHash: campaignHash ?? null };
  await updateSettings({ mcpSettings: { ...m, guideReadByCampaign: map } as any });
}

/** Whether the agent may write for THIS campaign now. Reading the guide for
 *  campaign A never authorises campaign B, and editing B's instructions
 *  (hash change) invalidates B's receipt. */
export async function checkGuideRead(campaignId?: string): Promise<{ ok: true } | { ok: false; error: string; message: string }> {
  const guide = await getMessageGuide();
  if (!guide.enforceRead) return { ok: true };
  const r = (await getReceipts())[campaignId ?? "__global"];
  let hashOk = true;
  if (campaignId) {
    const { getWritingGuidelines } = await import("./settings");
    const cur = await getWritingGuidelines({ campaignId, channel: "email" });
    hashOk = (r?.campaignHash ?? null) === cur.campaignHash;
  }
  const fresh =
    r?.version === guide.version && hashOk && r?.at != null &&
    Date.now() - new Date(r.at).getTime() < guide.readValidityHours * 3600 * 1000;
  if (fresh) return { ok: true };
  return {
    ok: false,
    error: "read_guidelines_first",
    message: `اقرأ get_writing_guidelines (الإصدار ${guide.version})${campaignId ? " مع campaignId لهذه الحملة" : ""} أولاً — قواعد الرسائل والإرسال وتعليمات الحملة مُلزِمة قبل أي مسودة.`,
  };
}
