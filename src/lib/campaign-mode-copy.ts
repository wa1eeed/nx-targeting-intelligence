/** Plain Saudi wording for the three campaign approval choices.
 * One source so the campaign form, campaign page, settings and badges
 * always say the same thing in words the owner actually uses. */
export const CAMPAIGN_MODE_COPY = {
  ManualApproval: {
    title: "أنا أعتمد كل رسالة",
    desc: "كل رسالة تنتظرك في «يحتاج اعتمادك». ما تطلع إلا إذا ضغطت اعتماد، وبعدها تطلع في وقت الإرسال المحدد.",
  },
  RestrictedAutoSend: {
    title: "الذكاء الاصطناعي يعتمد ويرسل",
    desc: "الذكاء الاصطناعي يقدر يعتمد الرسالة الأولى ويرسلها بدون ما ينتظرك. وإذا ما رد العميل، المتابعة والرسالة الأخيرة تطلعان من نفسها في موعدها. كل هذا داخل وقت الإرسال والحد اليومي، والعناوين الممنوعة ما يُرسل لها.",
  },
  ResearchOnly: {
    title: "بحث بس، بدون رسائل",
    desc: "نجمع العملاء المحتملين ونجهز الفرص بس. ما نكتب رسائل، وما نرسل شيء.",
  },
} as const;

export const CAMPAIGN_MODE_QUESTION = "من يقرر إن الرسالة تطلع؟";
