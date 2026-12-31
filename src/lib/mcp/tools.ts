import { z } from "zod";
import type { ReplyClass } from "@/lib/reply-classify";
import { logOperation } from "@/lib/services/logger";
import { approvedLessons, pendingLessonCount } from "@/lib/lessons";
import { getSettings, appendLearning, getOperationLimits, updateSettings, getWritingGuidelines, getActivityImagesCatalog, getDispatcherStatus, setDispatcherEnabled } from "@/lib/services/settings";
import { recordGuideRead, checkGuideRead } from "@/lib/services/message-guide";
import { getLandingGuidelines, recordLandingGuideRead, checkLandingGuideRead } from "@/lib/services/landing-guide";
import { createLandingPage, updateLandingPage, setLandingStatus, listLandingPages } from "@/lib/services/landing-pages";
import { getActiveCampaigns, getCampaignDetails, upsertCampaign } from "@/lib/services/campaigns";
import {
  upsertCompany,
  getCompany,
  searchCompanies,
  getCompaniesWithMissingData,
  upsertContact,
  getCompanyContacts,
} from "@/lib/services/companies";
import {
  upsertOpportunity,
  updateOpportunity,
  listOpportunities,
  getPendingFollowups,
} from "@/lib/services/opportunities";
import {
  getPendingTasks,
  claimTask,
  completeTask,
  failTask,
} from "@/lib/services/tasks";
import {
  createEmailDraft,
  updateEmailDraft,
  approveEmail,
  sendApprovedEmail,
  getEmailHistory,
  checkEligibility,
  getInboundEmails,
  setReplyClassification,
} from "@/lib/services/emails";
import { publishBriefing } from "@/lib/services/briefings";
import { getPerformanceSummary } from "@/lib/services/stats";
import { prisma } from "@/lib/prisma";
import { guardedAttempts, blockedAttempts, guardErrorMessage } from "@/lib/mcp-permissions";
import { getMcpPermissions } from "@/lib/services/settings";
import { getJourneyDue, runJourneyStep, getScheduledJourneyActions } from "@/lib/services/journey";
import { upsertSocialPost, listSocialPosts } from "@/lib/services/social";
import { getHotCompanies, getAbResults, getDeliverability } from "@/lib/services/growth";

export type ToolContext = { source: "mcp" };

export type McpTool = {
  name: string;
  description: string;
  schema: z.ZodTypeAny;
  handler: (args: any, ctx: ToolContext) => Promise<unknown>;
};

const eligibilityEnum = z.enum(["Unknown", "Eligible", "Ineligible", "Unsubscribed"]);

const companyShape = {
  id: z.string().optional(),
  nameEn: z.string().optional(),
  nameAr: z.string().optional(),
  sector: z.string().optional(),
  activity: z.string().optional(),
  description: z.string().optional(),
  companySize: z.string().optional(),
  commercialReg: z.string().optional(),
  country: z.string().optional(),
  region: z.string().optional(),
  city: z.string().optional(),
  address: z.string().optional(),
  website: z.string().optional(),
  domain: z.string().optional(),
  email: z.string().optional(),
  salesEmail: z.string().optional(),
  procurementEmail: z.string().optional(),
  adminEmail: z.string().optional(),
  phone: z.string().optional(),
  mobile: z.string().optional(),
  whatsapp: z.string().optional(),
  whatsappLink: z.string().optional(),
  contactEmails: z.array(z.object({ value: z.string(), label: z.string().optional(), source: z.string().optional() })).optional(),
  contactPhones: z.array(z.object({ value: z.string(), label: z.string().optional(), source: z.string().optional() })).optional(),
  socialLinks: z.record(z.string()).optional(),
  contactFormUrl: z.string().optional(),
  supplierRegUrl: z.string().optional(),
  mapsUrl: z.string().optional(),
  discoverySource: z.string().optional(),
  claudeAnalysis: z.string().optional(),
  fitScore: z.number().int().min(0).max(100).optional(),
  fitRating: z.enum(["Unknown", "Low", "Medium", "High"]).optional(),
  dataSources: z.array(z.any()).optional(),
  qualification: z
    .object({
      need: z.boolean().optional(),
      excluded: z.boolean().optional(),
      excludeReason: z.string().optional(),
    })
    .optional(),
  notes: z.string().optional(),
  campaignId: z.string().optional(),
  isTest: z.boolean().optional(),
};

export const tools: McpTool[] = [
  {
    name: "get_workspace_context",
    description:
      "اقرأ السياق التشغيلي: معلومات شركتنا والمنتجات والأسعار والسياسات وحدود العمليات والحملات النشطة. ابدأ كل مهمة بهذه الأداة.",
    schema: z.object({}),
    handler: async () => {
      const [settings, campaigns, limits] = await Promise.all([
        getSettings(),
        getActiveCampaigns(),
        getOperationLimits(),
      ]);
      return {
        company: settings.companyProfile,
        offerings: settings.offerings,
        emailTemplates: settings.emailTemplates,
        policies: {
          general: settings.claudeGeneralInstructions,
          research: settings.researchPolicy,
          marketing: settings.marketingPolicy,
          followup: settings.followupPolicy,
        },
        // Only owner-approved lessons shape work; pending AI proposals are
        // counted, never applied, until approved in Settings → القوالب والدروس.
        learnings: approvedLessons(settings.learnings),
        pendingLearningsAwaitingOwnerApproval: pendingLessonCount(settings.learnings),
        operationLimits: limits,
        activeCampaigns: campaigns.map((c) => ({
          id: c.id,
          name: c.name,
          objective: c.objective,
          product: c.product,
          mode: c.mode,
          priority: c.priority,
          companiesPerRun: c.companiesPerRun,
          minQualification: c.minQualification,
        })),
      };
    },
  },
  {
    name: "get_active_campaigns",
    description: "قائمة الحملات النشطة مع عدد العملاء المحتملين والفرص والمراسلات.",
    schema: z.object({}),
    handler: async () => getActiveCampaigns(),
  },
  {
    name: "get_campaign_details",
    description: "تفاصيل حملة محددة مع العملاء المحتملين والفرص المرتبطة.",
    schema: z.object({ campaignId: z.string() }),
    handler: async (a) => getCampaignDetails(a.campaignId),
  },
  {
    name: "get_writing_guidelines",
    description: "دليل صياغة رسائلنا الملزم (نهج المالك المعتمد: وضع العميل الفعلي الموثق وكلفة مشكلته بأسلوب لبق، عربي كامل ثم إنجليزي كامل، صورة تناسب نشاط العميل المحتمل، رابط تتبع UTM، امتثال ومناقصات منفصلان، بلا سعر + تعليمات الحملة). اقرأه قبل كتابة أي مسودة؛ إنشاء/تعديل المسودة مرفوض قبل قراءته. مرّر campaignId دائماً عند الكتابة لحملة حتى تصلك تعليماتها، وchannel=email.",
    schema: z.object({
      campaignId: z.string().optional(),
      channel: z.enum(["email", "whatsapp", "call"]).optional(),
    }),
    handler: async (a) => {
      if (a.campaignId) {
        const exists = await prisma.campaign.findUnique({ where: { id: a.campaignId }, select: { id: true } }).catch(() => null);
        if (!exists) return { error: "campaign_not_found", message: "campaignId غير موجود — لا يُسجل إيصال قراءة لحملة وهمية." };
      }
      const g = await getWritingGuidelines({ campaignId: a.campaignId, channel: a.channel });
      await recordGuideRead(g.version, a.campaignId, g.campaignHash); // per-campaign receipt
      return g;
    },
  },
  {
    name: "list_activity_images",
    description: "صور الأنشطة: approved هي المعتمدة من المالك فقط (كل صورة موسومة بنشاطها) وهي وحدها القابلة للاختيار الحر؛ candidates صور استُخدمت فعلاً في رسائل مرسلة وتنتظر اعتماد المالك لنشاطها. اختر صورة تناسب نشاط العميل المحتمل تحديداً؛ إن لم توجد صورة معتمدة لنشاطه فلا تفرض صورة نشاط آخر — ولّد صورة بهوية الحملة واعرضها على المالك قبل أول استعمال.",
    schema: z.object({ activity: z.string().optional() }),
    handler: async (a) => {
      const catalog = await getActivityImagesCatalog(a.activity);
      return {
        images: catalog.approved,
        candidates: catalog.candidates,
        totalApproved: catalog.totalApproved,
        totalCandidates: catalog.totalCandidates,
        rule: catalog.rule,
      };
    },
  },
  {
    name: "approve_activity_images",
    description: "اعتماد صور أنشطة مرشحة في سجل الصور المعتمدة دفعة واحدة، كل صورة بنشاطها الموثق (قرار مالك صريح). صورة بلا نشاط أو رابط غير https تُتخطى وتُذكر ولا تُعتمد. يحتاج إذن كتابة النمو.",
    schema: z.object({
      images: z.array(z.object({
        url: z.string(),
        caption: z.string().optional(),
        activity: z.string(),
      })).min(1).max(50),
    }),
    handler: async (a) => {
      const { approveActivityImagesAction } = await import("@/lib/services/settings");
      const result = await approveActivityImagesAction(a.images, "owner-via-mcp");
      return { approvedCount: result.approvedCount, approved: result.approved, skipped: result.skipped, registryCount: result.registryCount };
    },
  },
  {
    name: "search_companies",
    description: "ابحث وصفِّ العملاء المحتملين. يدعم البحث النصي والتصفية والترقيم.",
    schema: z.object({
      query: z.string().optional(),
      sector: z.string().optional(),
      country: z.string().optional(),
      fitRating: z.enum(["Unknown", "Low", "Medium", "High"]).optional(),
      campaignId: z.string().optional(),
      take: z.number().int().min(1).max(100).optional(),
      skip: z.number().int().min(0).optional(),
      orderBy: z.enum(["recent", "fit", "completeness"]).optional(),
      includeTest: z.boolean().optional(),
      onlyTest: z.boolean().optional(),
    }),
    handler: async (a) => searchCompanies(a),
  },
  {
    name: "get_company_details",
    description: "ملف عميل محتمل شامل: البيانات وجهات الاتصال والفرص والمراسلات.",
    schema: z.object({ companyId: z.string() }),
    handler: async (a) => getCompany(a.companyId),
  },
  {
    name: "upsert_company",
    description:
      "أنشئ أو حدّث عميلاً محتملاً (عميل محتمل أو فرد). يمنع التكرار عبر النطاق أو الاسم. لا يمسح القيم الموجودة عند إرسال حقول ناقصة. سجّل مصادر البيانات. مهم: لكل عميل محتمل سجّل كل وسائل التواصل المكتشفة لا واحدة فقط — ضع الأرقام والإيميلات الإضافية في contactPhones/contactEmails (كل عنصر {value, label, source}). ولا تُنشئ عميلاً محتملاً بلا وسيلة تواصل واحدة على الأقل (بريد/هاتف/جوال/واتساب/نموذج/حساب تواصل) — فالعميل المحتمل الذي لا يمكن مراسلته لا يُرصد. اضبط qualification لتوضيح تأهيل الفرصة: need=true عند تأكيد احتياج ملموس لخدماتنا ومنتجاتنا، excluded=true مع excludeReason إن كان خارج النطاق أو يملك الحل أو منافساً (تظهر كشريط «X من ٣» للمستخدم؛ معيار الملاءمة يُشتق تلقائياً من fitScore).",
    schema: z.object(companyShape),
    handler: async (a) => {
      const r = await upsertCompany(a);
      return { id: r.company.id, created: r.created, dataCompleteness: r.company.dataCompleteness };
    },
  },
  {
    name: "update_company_contact_data",
    description:
      "حدّث بيانات التواصل لعميل محتمل موجود (بريد المبيعات/الإدارة، الهاتف، الجوال، الواتساب، روابط التواصل). مرّر companyId.",
    schema: z.object({
      companyId: z.string(),
      email: z.string().optional(),
      salesEmail: z.string().optional(),
      procurementEmail: z.string().optional(),
      adminEmail: z.string().optional(),
      phone: z.string().optional(),
      mobile: z.string().optional(),
      whatsapp: z.string().optional(),
      whatsappLink: z.string().optional(),
      contactEmails: z.array(z.object({ value: z.string(), label: z.string().optional(), source: z.string().optional() })).optional(),
      contactPhones: z.array(z.object({ value: z.string(), label: z.string().optional(), source: z.string().optional() })).optional(),
      socialLinks: z.record(z.string()).optional(),
      contactFormUrl: z.string().optional(),
      supplierRegUrl: z.string().optional(),
      mapsUrl: z.string().optional(),
      dataSources: z.array(z.any()).optional(),
    }),
    handler: async (a) => {
      const { companyId, ...rest } = a;
      const r = await upsertCompany({ id: companyId, ...rest });
      return { id: r.company.id, dataCompleteness: r.company.dataCompleteness };
    },
  },
  {
    name: "get_companies_with_missing_data",
    description: "العملاء المحتملون ذوو البيانات الناقصة (الأقل اكتمالاً أولاً) — قائمة عمل الإثراء.",
    schema: z.object({ take: z.number().int().min(1).max(100).optional() }),
    handler: async (a) => getCompaniesWithMissingData(a.take ?? 25),
  },
  {
    name: "upsert_contact",
    description: "أضف أو حدّث جهة اتصال مرتبطة بعميل محتمل، مع أهلية كل قناة تواصل.",
    schema: z.object({
      id: z.string().optional(),
      companyId: z.string(),
      name: z.string().optional(),
      title: z.string().optional(),
      department: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      mobile: z.string().optional(),
      whatsapp: z.string().optional(),
      profileUrl: z.string().optional(),
      source: z.string().optional(),
      emailEligibility: eligibilityEnum.optional(),
      whatsappEligibility: eligibilityEnum.optional(),
      phoneEligibility: eligibilityEnum.optional(),
      smsEligibility: eligibilityEnum.optional(),
      notes: z.string().optional(),
    }),
    handler: async (a) => {
      const c = await upsertContact(a);
      return { id: c.id };
    },
  },
  {
    name: "get_company_contacts",
    description: "جهات الاتصال المسجلة لعميل محتمل.",
    schema: z.object({ companyId: z.string() }),
    handler: async (a) => getCompanyContacts(a.companyId),
  },
  {
    name: "list_opportunities",
    description: "قائمة الفرص مع التصفية حسب الحالة والأولوية والحملة والعميل المحتمل.",
    schema: z.object({
      status: z.string().optional(),
      priority: z.string().optional(),
      campaignId: z.string().optional(),
      companyId: z.string().optional(),
      minScore: z.number().int().optional(),
      includeTest: z.boolean().optional(),
      onlyTest: z.boolean().optional(),
      take: z.number().int().min(1).max(100).optional(),
      skip: z.number().int().min(0).optional(),
    }),
    handler: async (a) => listOpportunities(a),
  },
  {
    name: "upsert_opportunity",
    description:
      "سجّل فرصة مؤهلة. يتطلب companyId والاحتياج need. أرفق الأدلة evidence (نص، رابط، تاريخ) ودرجة التأهيل. شرط: يجب أن يملك العميل المحتمل وسيلة تواصل واحدة على الأقل، وإلا رُفض الإنشاء — أضف وسيلة تواصل للعميل المحتمل أولاً. الحالة Won تتطلب dealValueSar (قيمة الصفقة بالريال) والحالة Lost تتطلب outcomeReason من ليش خسرنا المعرفة، وإلا رُفض التحديث.",
    schema: z.object({
      id: z.string().optional(),
      companyId: z.string().optional(),
      campaignId: z.string().nullable().optional(),
      need: z.string().optional(),
      targetingReason: z.string().optional(),
      evidence: z.array(z.any()).optional(),
      qualificationScore: z.number().int().min(0).max(100).optional(),
      confidence: z.number().int().min(0).max(100).optional(),
      product: z.string().optional(),
      outreachStrategy: z.string().optional(),
      estimatedValue: z.number().nullable().optional(),
      currency: z.string().optional(),
      status: z.string().optional(),
      priority: z.string().optional(),
      nextAction: z.string().optional(),
      followupAt: z.string().nullable().optional(),
      outcomeReason: z.string().optional(),
      dealValueSar: z.number().positive().optional(),
      dealContractType: z.enum(["one_time", "monthly", "yearly"]).optional(),
      notes: z.string().optional(),
    }),
    handler: async (a) => {
      const r = await upsertOpportunity(a, "mcp");
      return { id: r.opportunity.id, created: r.created };
    },
  },
  {
    name: "update_opportunity",
    description: "حدّث حالة أو أولوية أو الإجراء التالي أو موعد المتابعة لفرصة. Won تتطلب dealValueSar وLost تتطلب outcomeReason من القائمة.",
    schema: z.object({
      id: z.string(),
      status: z.string().optional(),
      priority: z.string().optional(),
      nextAction: z.string().optional(),
      followupAt: z.string().nullable().optional(),
      outcomeReason: z.string().optional(),
      dealValueSar: z.number().positive().optional(),
      dealContractType: z.enum(["one_time", "monthly", "yearly"]).optional(),
      notes: z.string().optional(),
      qualificationScore: z.number().int().optional(),
    }),
    handler: async (a) => {
      const { id, ...rest } = a;
      const o = await updateOpportunity(id, rest, "mcp");
      return { id: o.id, status: o.status };
    },
  },
  {
    name: "get_pending_tasks",
    description: "المهام المعلقة بترتيب الأولوية. يستعيد المهام المتوقفة تلقائياً.",
    schema: z.object({ take: z.number().int().min(1).max(50).optional() }),
    handler: async (a) => getPendingTasks(a.take ?? 10),
  },
  {
    name: "claim_task",
    description: "احجز مهمة للتنفيذ (يمنع التنفيذ المتكرر). أعد claimToken لاستخدامه عند الإكمال.",
    schema: z.object({ taskId: z.string() }),
    handler: async (a) => claimTask(a.taskId),
  },
  {
    name: "complete_task",
    description: "أكمل مهمة محجوزة وسجّل النتيجة. يتطلب claimToken الصحيح.",
    schema: z.object({ taskId: z.string(), claimToken: z.string(), result: z.any().optional() }),
    handler: async (a) => completeTask(a.taskId, a.claimToken, a.result),
  },
  {
    name: "fail_task",
    description: "علّم مهمة بأنها فشلت مع سبب الخطأ. يتطلب claimToken.",
    schema: z.object({ taskId: z.string(), claimToken: z.string(), error: z.string() }),
    handler: async (a) => failTask(a.taskId, a.claimToken, a.error),
  },
  {
    name: "create_email_draft",
    description:
      "أنشئ مسودة رسالة مخصصة (لا تُرسل). اربطها بالعميل المحتمل والفرصة والحملة. أرفق دائماً: ليش هاللغة؟ (languageReason)، وضع العميل المحتمل (companyAnalysis)، ليش هالصياغة؟/النبرة (formatRationale)، ونصايح الاستهداف (targetingAdvice). يمكن إضافة وسائط (صور/فيديو عبر رابط) ومرفقات (attachments: [{filename,url}]). ملاحظة: إذا كانت للحملة مرفقات افتراضية (مثل البروشور) فهي تُرفَق تلقائياً بكل رسالة — لا تكرّرها هنا؛ واضبط inheritCampaignAssets=false فقط إذا أردت هذه الرسالة دون مرفقات الحملة. اكتب نصّاً احترافياً مرتّباً: فقرات قصيرة يفصل بينها سطر فارغ، تحيّة في أول سطر، ودعوة واضحة في النهاية؛ المنصة تحوّل الأسطر إلى فقرات تلقائياً فلا حاجة لكتابة HTML. لا تكتب توقيعاً أو خاتمة (اسم/هاتف/بريد/شعار) في نص الرسالة — المنصة تضيف توقيعاً موحّداً تلقائياً في النهاية. الإرسال يحتاج اعتماداً. بوابات صارمة: حملة موقفة ترفض احفظ كمسودة أصلاً؛ وإذا كان النص قالباً مؤقتاً بانتظار توليد حقيقي مرّر contentGenerated=false — رسالة غير مولّدة لا تُعتمد ولا تُرسل أبداً حتى بعد استئناف الحملة.",
    schema: z.object({
      toEmail: z.string(),
      subject: z.string(),
      body: z.string(),
      language: z.string().optional(),
      companyId: z.string().optional(),
      contactId: z.string().optional(),
      opportunityId: z.string().optional(),
      campaignId: z.string().optional(),
      targetingReason: z.string().optional(),
      languageReason: z.string().optional(),
      companyAnalysis: z.string().optional(),
      formatRationale: z.string().optional(),
      targetingAdvice: z.string().optional(),
      media: z
        .array(z.object({ type: z.enum(["image", "video"]), url: z.string(), caption: z.string().optional() }))
        .optional(),
      attachments: z.array(z.object({ filename: z.string(), url: z.string() })).optional(),
      inheritCampaignAssets: z.boolean().optional(),
      contentGenerated: z.boolean().optional(),
    }),
    handler: async (a) => {
      const gate = await checkGuideRead(a.campaignId);
      if (!gate.ok) return { error: gate.error, message: gate.message };
      const e = await createEmailDraft(a, "mcp");
      return { id: e.id, status: e.status, contentGenerated: e.contentGenerated };
    },
  },
  {
    name: "update_email_draft",
    description:
      "عدّل مسودة موجودة (الموضوع/المحتوى/اللغة/التحليل/النصائح/الوسائط/المرفقات). تعديل رسالة معتمدة يعيدها لمسودة لإعادة الاعتماد.",
    schema: z.object({
      emailId: z.string(),
      subject: z.string().optional(),
      body: z.string().optional(),
      language: z.string().optional(),
      targetingReason: z.string().optional(),
      languageReason: z.string().optional(),
      companyAnalysis: z.string().optional(),
      formatRationale: z.string().optional(),
      targetingAdvice: z.string().optional(),
      media: z
        .array(z.object({ type: z.enum(["image", "video"]), url: z.string(), caption: z.string().optional() }))
        .optional(),
      attachments: z.array(z.object({ filename: z.string(), url: z.string() })).optional(),
      inheritCampaignAssets: z.boolean().optional(),
      contentGenerated: z.boolean().optional(),
    }),
    handler: async (a) => {
      const existing = await prisma.emailMessage.findUnique({ where: { id: a.emailId }, select: { campaignId: true } });
      const gate = await checkGuideRead(existing?.campaignId ?? undefined);
      if (!gate.ok) return { error: gate.error, message: gate.message };
      const { emailId, ...rest } = a;
      const e = await updateEmailDraft(emailId, rest);
      return { id: e.id, status: e.status, contentGenerated: e.contentGenerated };
    },
  },
  // ── Landing pages (native, hosted at /landing/<slug>) ──────────────────────
  {
    name: "get_landing_guide",
    description:
      "دليل تصميم صفحات الهبوط الملزم (قواعد إلزامية/موصى بها/ممنوعة: البنية، المصداقية، الهوية، SEO، الأداء). اقرأه قبل إنشاء أو نشر أي صفحة هبوط؛ create/update/publish مرفوضة قبل قراءته (صلاحية القراءة بالساعات).",
    schema: z.object({}),
    handler: async () => {
      const g = await getLandingGuidelines();
      await recordLandingGuideRead(g.version);
      return g;
    },
  },
  {
    name: "create_landing_page",
    description:
      "أنشئ صفحة هبوط جديدة (مسودة، لا تُنشر). مرّر عنواناً وHTML للمحتوى (بنية الصفحة: hero + فوائد + دعوة للفعل، مع <style> للتنسيق؛ لا سكربتات). اكتب نصّاً صادقاً فقط وفق دليل الهبوط، بهوية شركتنا البصرية، متجاوباً على الجوال. مرّر slug إنجليزياً قصيراً للرابط العام (/landing/<slug>)؛ إن تُرك والعنوان عربي يُولَّد رابط عشوائي. يمكن ربطها بحملة (campaignId) وإضافة seoTitle/seoDescription. الإنشاء يحتاج قراءة get_landing_guide أولاً؛ والنشر لاحقاً عبر publish_landing_page بعد مراجعتك.",
    schema: z.object({
      title: z.string(),
      html: z.string().optional(),
      slug: z.string().optional(),
      seoTitle: z.string().optional(),
      seoDescription: z.string().optional(),
      campaignId: z.string().optional(),
    }),
    handler: async (a) => {
      const gate = await checkLandingGuideRead();
      if (!gate.ok) return { error: gate.error, message: gate.message };
      const { version } = await getLandingGuidelines();
      const p = await createLandingPage({ ...a, guideVersion: version }, "mcp");
      return { id: p.id, slug: p.slug, status: p.status, url: `/landing/${p.slug}` };
    },
  },
  {
    name: "update_landing_page",
    description: "عدّل صفحة هبوط (العنوان/المحتوى HTML/الـSEO/الحملة). التعديل يحتاج قراءة get_landing_guide أولاً.",
    schema: z.object({
      id: z.string(),
      title: z.string().optional(),
      html: z.string().optional(),
      slug: z.string().optional(),
      seoTitle: z.string().optional(),
      seoDescription: z.string().optional(),
      campaignId: z.string().optional(),
    }),
    handler: async (a) => {
      const gate = await checkLandingGuideRead();
      if (!gate.ok) return { error: gate.error, message: gate.message };
      const { id, ...rest } = a;
      const p = await updateLandingPage(id, rest, "mcp");
      return { id: p.id, slug: p.slug, status: p.status, url: `/landing/${p.slug}` };
    },
  },
  {
    name: "publish_landing_page",
    description: "انشر صفحة هبوط (تصبح متاحة على /landing/<slug>). استخدمها بعد اعتماد المحتوى.",
    schema: z.object({ id: z.string() }),
    handler: async (a) => {
      const gate = await checkLandingGuideRead();
      if (!gate.ok) return { error: gate.error, message: gate.message };
      const p = await setLandingStatus(a.id, "published", "mcp");
      return { id: p.id, slug: p.slug, status: p.status, url: `/landing/${p.slug}` };
    },
  },
  {
    name: "unpublish_landing_page",
    description: "ألغِ نشر صفحة هبوط (تعود مسودة ولا تظهر للعامة).",
    schema: z.object({ id: z.string() }),
    handler: async (a) => {
      const p = await setLandingStatus(a.id, "draft", "mcp");
      return { id: p.id, slug: p.slug, status: p.status };
    },
  },
  {
    name: "list_landing_pages",
    description: "اسرد صفحات العرض (العنوان، الرابط، الحالة، المشاهدات، الحملة المرتبطة).",
    schema: z.object({}),
    handler: async () => {
      const pages = await listLandingPages();
      return pages.map((p) => ({ id: p.id, title: p.title, slug: p.slug, url: `/landing/${p.slug}`, status: p.status, views: p.views, campaign: p.campaign?.name ?? null }));
    },
  },
  {
    name: "approve_email",
    description:
      "اعتمد مسودة للإرسال. عبر MCP لا يُسمح بالاعتماد إلا إذا كانت الحملة في وضع RestrictedAutoSend؛ غير ذلك الاعتماد قرار بشري من الواجهة.",
    schema: z.object({ emailId: z.string() }),
    handler: async (a) => {
      const e = await approveEmail(a.emailId, "claude-mcp", "mcp");
      return { id: e.id, status: e.status };
    },
  },
  {
    name: "get_email_eligibility",
    description: "تحقق من أهلية عنوان بريد قبل الإرسال (الممنوعين من المراسلة، أهلية جهة الاتصال، حالة الحملة والحدود).",
    schema: z.object({
      toEmail: z.string(),
      contactId: z.string().optional(),
      campaignId: z.string().optional(),
    }),
    handler: async (a) => checkEligibility(a),
  },
  {
    name: "send_approved_email",
    description:
      "أرسل رسالة معتمدة فقط. يتحقق Backend من الاعتماد والأهلية والحدود ويستخدم Idempotency Key. لا يمكن تجاوز هذه الضوابط.",
    schema: z.object({ emailId: z.string(), idempotencyKey: z.string().optional() }),
    handler: async (a) => sendApprovedEmail({ id: a.emailId, idempotencyKey: a.idempotencyKey, automated: true }),
  },
  {
    name: "get_email_history",
    description: "سجل المراسلات (صادر/وارد) مع التصفية.",
    schema: z.object({
      companyId: z.string().optional(),
      campaignId: z.string().optional(),
      direction: z.enum(["Outbound", "Inbound"]).optional(),
      status: z.string().optional(),
      take: z.number().int().min(1).max(100).optional(),
    }),
    handler: async (a) => getEmailHistory(a),
  },
  {
    name: "get_inbound_emails",
    description: "الردود الواردة المسجلة — مع نصّ ردّ العميل (بلا اقتباس)، تصنيفها الحالي ومصدره، وعلامة needsReview للتي تحتاج مراجعتك الذكية.",
    schema: z.object({ take: z.number().int().min(1).max(100).optional() }),
    handler: async (a) => getInboundEmails(a.take ?? 50),
  },
  {
    name: "classify_inbound_reply",
    description:
      "صنّف ردّاً وارداً بذكاء بعد قراءته، واقترح الإجراء التالي ومسودة ردّ. يحدّث التصنيف وملاحظتك فقط لمساعدة المؤسس — لا يرسل ولا يمنع ولا يغيّر حالة الفرصة. استعمله لمراجعة الردود ذات needsReview=true (خصوصاً «يحتاج مراجعة»). التصنيفات: interested (مهتم)، requested_stop (يطلب إيقاف المراسلة)، auto_reply (رد آلي)، other (يحتاج مراجعة). ملاحظة: التصنيف requested_stop لا يمنع البريد تلقائياً — المنع يبقى عبر رابط إلغاء الاشتراك أو الشكوى؛ اذكر في note إن كنت توصي بالمنع.",
    schema: z.object({
      emailId: z.string(),
      classification: z.enum(["interested", "requested_stop", "auto_reply", "other"]),
      note: z.string().optional(),
      suggestedReply: z.string().optional(),
    }),
    handler: async (a) =>
      setReplyClassification(a.emailId, a.classification as ReplyClass, { note: a.note, suggestedReply: a.suggestedReply, source: "claude" }),
  },
  {
    name: "get_pending_followups",
    description: "الفرص التي حان موعد متابعتها.",
    schema: z.object({ take: z.number().int().min(1).max(100).optional(), includeTest: z.boolean().optional() }),
    handler: async (a) => getPendingFollowups(a.take ?? 50, { includeTest: a.includeTest }),
  },
  {
    name: "publish_briefing",
    description: "انشر إحاطة تنفيذية داخل المنصة لتظهر في مركز القيادة.",
    schema: z.object({
      title: z.string(),
      content: z.string(),
      highlights: z.array(z.string()).optional(),
      period: z.string().optional(),
      campaignId: z.string().optional(),
    }),
    handler: async (a) => {
      const b = await publishBriefing({ ...a, createdBy: "mcp" });
      return { id: b.id };
    },
  },
  {
    name: "save_business_learning",
    description:
      "اقترح درساً من نتيجة حقيقية (رد، نقر، اجتماع، رفض) مع مصدره. الدرس ينحفظ «اقتراح غير معتمد» وما ينطبق على الاستهداف أو الرسائل إلا بعد اعتماد المالك في الإعدادات. لا تقترح دروساً عامة بلا مصدر.",
    schema: z.object({
      note: z.string(),
      context: z.string().optional(),
      source: z.string().describe("مصدر الدرس: أي رد/نتيجة/جولة وتاريخها"),
      confidence: z.number().int().min(0).max(100).optional(),
    }),
    handler: async (a) => {
      await appendLearning(a.note, a.context, a.source, a.confidence);
      return { ok: true, status: "pending", note: "بانتظار اعتماد المالك في الإعدادات قبل ما ينطبق" };
    },
  },
  {
    name: "get_hot_companies",
    description: "العملاء السخنين الآن بدرجة الاهتمام وأسبابها، مع رقم الهاتف/واتساب مكتملاً من العميل المحتمل وجهات اتصاله (contact) والناقص صراحة: needsNumberSearch=true يعني لا رقم أصلاً ومهمة بحث الرقم تسبق أي اتصال. بيانات الاختبار مستبعدة افتراضياً. قراءة فقط — المتابعة مهمة للمالك، لا إرسال تلقائي.",
    schema: z.object({ limit: z.number().int().min(1).max(50).optional(), includeTest: z.boolean().optional() }),
    handler: async (a) => getHotCompanies(a.limit ?? 10, { includeTest: a.includeTest }),
  },
  {
    name: "get_ab_results",
    description: "نتيجة اختبار A/B لحملة: مرسلة/نقر/رد لكل نسخة والحكم (الرد أولاً ثم النقر، بعد 30 لكل نسخة).",
    schema: z.object({ campaignId: z.string() }),
    handler: async (a) => (await getAbResults(a.campaignId)) ?? { note: "لا اختبار A/B شغال في هذي الحملة." },
  },
  {
    name: "get_deliverability",
    description: "سلامة الإرسال آخر N يوم: ارتداد وشكاوى ومنع مع حدود الأمان وحكم واضح.",
    schema: z.object({ days: z.number().int().min(1).max(90).optional() }),
    handler: async (a) => getDeliverability(a.days ?? 30),
  },
  {
    name: "get_performance_summary",
    description: "ملخص الأداء: الإحصائيات وتوزيع الفرص ونتائج الحملات.",
    schema: z.object({}),
    handler: async () => getPerformanceSummary(),
  },
  {
    name: "update_settings",
    description:
      "حدّث المعرفة التجارية والسياسات (معلومات شركتنا، المنتجات، الأسعار، العملاء المثاليون، السياسات، حدود العمليات). يحدّث الحقول المُرسلة فقط ولا يمسح غيرها.",
    schema: z.object({
      companyProfile: z.any().optional(),
      // Flexible offerings list: [{ name, description }]; description is free text
      // and may include pricing and ideal-customer notes.
      offerings: z
        .array(z.object({ name: z.string(), description: z.string() }))
        .optional(),
      claudeGeneralInstructions: z.string().optional(),
      researchPolicy: z.string().optional(),
      marketingPolicy: z.string().optional(),
      followupPolicy: z.string().optional(),
      operationLimits: z.any().optional(),
      mcpSettings: z.any().optional(),
      resendSettings: z.any().optional(),
    }),
    handler: async (a) => {
      await updateSettings(a);
      return { ok: true };
    },
  },
  {
    name: "upsert_campaign",
    description:
      "أنشئ أو حدّث حملة استهداف (مرّر id للتحديث). الحملة مجموعة تعليمات وأهداف يقرأها الذكاء الاصطناعي في كل تشغيل. يمكن ضبط نافذة الإرسال المفضّلة (sendWindowStart/sendWindowEnd بصيغة HH:MM 24 ساعة) والحد اليومي للرسائل وإيقاف الإرسال مؤقتاً (sendingPaused) وتفعيل المتابعة (followupEnabled). ويمكن ضبط مرفقات افتراضية للحملة: defaultMedia (صور/فيديو) وdefaultAttachments (ملفات مثل البروشور) تُرفَق تلقائياً بكل رسالة في الحملة ما لم تُلغِ المسودة الوراثة. ملاحظة صلاحيات: تغيير حالة/وضع الحملة أو حدود الجدولة أو قواعد المسار ممنوع عبر MCP افتراضياً ما لم يفعّله المالك في الإعدادات. ويمكن ضبط مسار تسويق (journey): خطوات متتابعة لكل منها محفّز (on: clicked/opened/no_open/no_reply مع afterDays للزمنية) وإجراء (auto_send يرسل آلياً عند RestrictedAutoSend، أو queue يضع مسودة/مهمة للمراجعة) ونص الرسالة.",
    schema: z.object({
      id: z.string().optional(),
      name: z.string().optional(),
      objective: z.string().optional(),
      product: z.string().optional(),
      targetDescription: z.string().optional(),
      geoMarket: z.string().optional(),
      targetingCriteria: z.string().optional(),
      needSignals: z.string().optional(),
      exclusionCriteria: z.string().optional(),
      preferredSources: z.string().optional(),
      minQualification: z.number().int().min(0).max(100).optional(),
      companiesPerRun: z.number().int().min(1).max(100).optional(),
      extraInstructions: z.string().optional(),
      priority: z.enum(["Low", "Medium", "High", "Urgent"]).optional(),
      status: z.enum(["Draft", "Active", "Paused", "Archived"]).optional(),
      mode: z.enum(["ResearchOnly", "ManualApproval", "RestrictedAutoSend"]).optional(),
      dailyEmailLimit: z.number().int().min(0).optional(),
      sendWindowStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      sendWindowEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      sendingPaused: z.boolean().optional(),
      followupEnabled: z.boolean().optional(),
      defaultMedia: z
        .array(z.object({ type: z.enum(["image", "video"]), url: z.string(), caption: z.string().optional() }))
        .optional(),
      defaultAttachments: z.array(z.object({ filename: z.string(), url: z.string() })).optional(),
      journey: z
        .object({
          enabled: z.boolean().optional(),
          steps: z
            .array(
              z.object({
                id: z.string(),
                name: z.string().optional(),
                trigger: z.object({
                  on: z.enum(["clicked", "opened", "no_open", "no_reply"]),
                  afterDays: z.number().int().min(0).optional(),
                }),
                delayMinutes: z.number().int().min(0).optional(),
                action: z.enum(["auto_send", "queue"]),
                subject: z.string().optional(),
                body: z.string().optional(),
                inheritAssets: z.boolean().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
    }),
    handler: async (a) => {
      const c = await upsertCampaign(a);
      return { id: c.id, name: c.name, status: c.status };
    },
  },
  {
    name: "get_journey_actions",
    description:
      "خطوات مسار التسويق المستحقّة: الزمنية (لم تُفتح/لم يُرد بعد N أيام) والمجدولة بمهلة بعد فتح/نقر. مجدول داخلي يُنفّذها كل دقيقة تلقائياً؛ هذه الأداة للاطّلاع أو للتنفيذ اليدوي عبر run_journey_step عند الحاجة. لكل عنصر: opportunityId وstepId.",
    schema: z.object({}),
    handler: async () => {
      const due = await getJourneyDue();
      const scheduled = await getScheduledJourneyActions();
      return { timeDueCount: due.length, scheduledCount: scheduled.length, timeDue: due, scheduled };
    },
  },
  {
    name: "run_journey_step",
    description:
      "نفّذ خطوة مسار محدّدة لفرصة (من get_journey_actions): تُنشئ المسودة وتربطها بالخطوة، وترسلها آلياً إذا كانت الخطوة auto_send والحملة RestrictedAutoSend وغير موقوفة؛ وإلا تضعها في الطابور كمهمة للمراجعة.",
    schema: z.object({ opportunityId: z.string(), stepId: z.string() }),
    handler: async (a) => runJourneyStep(a.opportunityId, a.stepId),
  },
  {
    name: "upsert_social_post",
    description:
      "أنشئ أو حدّث منشور محتوى للسوشال ميديا (تيك توك أولاً) كمسودة قابلة للمراجعة في قسم «السوشال». استخدمه لتوليد محتوى تسويقي: اكتب caption جذّاباً بنبرة المنصة، وhashtags مناسبة، وحدّد kind: «slideshow» (سلايدات صور — الأسرع تنفيذاً) أو «video» أو «image»، وضع media كمصفوفة [{type:'image'|'video', url, caption?}] (روابط صور/فيديو جاهزة؛ لوضع السلايدات رتّب الصور بالترتيب). اربطه اختيارياً بـ companyId/opportunityId/campaignId. الحالة الافتراضية «draft»؛ اضبط status:'ready' عندما يكون المحتوى جاهزاً لاعتماد المستخدم ونشره. لا يُنشَر تلقائياً على تيك توك (النشر الفعلي عبر TikTok API مرحلة قادمة تتطلب ربط الحساب ومراجعة التطبيق).",
    schema: z.object({
      id: z.string().optional(),
      platform: z.string().optional(),
      kind: z.enum(["slideshow", "video", "image"]).optional(),
      status: z.enum(["draft", "ready", "scheduled", "published", "failed"]).optional(),
      title: z.string().optional(),
      caption: z.string().optional(),
      hashtags: z.array(z.string()).optional(),
      media: z.array(z.object({ type: z.enum(["image", "video"]), url: z.string(), caption: z.string().optional() })).optional(),
      scheduledAt: z.string().optional(),
      companyId: z.string().optional(),
      opportunityId: z.string().optional(),
      campaignId: z.string().optional(),
    }),
    handler: async (a) => {
      const p = await upsertSocialPost({ ...a, createdBy: "mcp" });
      return { id: p.id, status: p.status, platform: p.platform, kind: p.kind };
    },
  },
  {
    name: "list_social_posts",
    description: "اعرض منشورات السوشال ميديا (اختياري: status, platform). لمعرفة ما أُنشئ وما ينتظر الاعتماد أو النشر.",
    schema: z.object({
      status: z.enum(["draft", "ready", "scheduled", "published", "failed"]).optional(),
      platform: z.string().optional(),
      take: z.number().int().min(1).max(100).optional(),
    }),
    handler: async (a) => listSocialPosts(a),
  },
// ------------------------------------------------ complete growth (2026-12-29)
  // Read tools are free; write tools require allowGrowthWrites (owner toggle
  // in Settings). Secrets are never accepted or returned via MCP.
  {
    name: "get_ab_results_by_step",
    description: "نتائج A/B حية لكل خطوة مسار مع الدلالة الإحصائية (z-test) والفائز المقترح. campaignId مطلوب.",
    schema: z.object({ campaignId: z.string() }),
    handler: async (a) => (await import("@/lib/services/growth")).getAbResultsByStep(a.campaignId),
  },
  {
    name: "apply_ab_winner",
    description: "اعتماد فائز A/B لخطوة (إيقاف الخاسر للرسائل القادمة فقط، القائمة ما تتغير). يحتاج إذن كتابة النمو وفائزاً مؤكداً إحصائياً أو force.",
    schema: z.object({ campaignId: z.string(), stepId: z.string(), winner: z.enum(["A", "B"]).optional(), force: z.boolean().optional() }),
    handler: async (a) => (await import("@/lib/services/growth")).applyAbWinner(a.campaignId, a.stepId, { winner: a.winner, force: a.force, by: "mcp" }),
  },
  {
    name: "search_hot_companies",
    description: "بحث/فلترة العملاء المحتملين المهتمين مع عوامل الدرجة المفسرة بالعربي.",
    schema: z.object({ q: z.string().optional(), level: z.enum(["hot", "warm"]).optional(), minScore: z.number().optional(), campaignId: z.string().optional(), limit: z.number().int().min(1).max(100).optional(), includeTest: z.boolean().optional() }),
    handler: async (a) => (await import("@/lib/services/growth")).searchHotCompanies(a),
  },
  {
    name: "get_company_summary",
    description: "ملخص عميل محتمل: درجة اهتمام بعواملها، فرص، تفاعل بريد، حالة إيقاف، مهام قنوات، حجوزات ومكالمات.",
    schema: z.object({ companyId: z.string() }),
    handler: async (a) => (await import("@/lib/services/growth")).getCompanySummary(a.companyId),
  },
  {
    name: "get_channel_tasks",
    description: "مهام القنوات (اتصال/واتساب يدوي/LinkedIn) المستحقة مع روابط إجراء يدوية. واتساب مهمة ونص ورابط wa.me — ما يُرسل تلقائياً إلا بمزود مفعّل وموافقة صريحة.",
    schema: z.object({ status: z.string().optional(), channel: z.string().optional(), companyId: z.string().optional() }),
    handler: async (a) => (await import("@/lib/services/channel-tasks")).listChannelTasks(a),
  },
  {
    name: "complete_channel_task",
    description: "إنجاز مهمة قناة مع نتيجة اختيارية. يحتاج إذن كتابة النمو.",
    schema: z.object({ id: z.string(), result: z.string().optional() }),
    handler: async (a) => (await import("@/lib/services/channel-tasks")).completeChannelTask(a.id, a.result),
  },
  {
    name: "get_deliverability_center",
    description: "مركز سلامة الإرسال: فترات 7/30/90 يوماً واتجاه يومي 30 يوماً وتنبيهات الحدود.",
    schema: z.object({}),
    handler: async () => (await import("@/lib/services/deliverability-center")).getDeliverabilityCenter(),
  },
  {
    name: "check_domain_dns",
    description: "فحص SPF/DKIM/DMARC فعلي عبر DNS لنطاق إرسال مع إرشاد إصلاح عربي لكل فشل.",
    schema: z.object({ domain: z.string(), dkimSelectors: z.array(z.string()).optional() }),
    handler: async (a) => (await import("@/lib/services/deliverability-center")).checkDomainDns(a.domain, { dkimSelectors: a.dkimSelectors }),
  },
  {
    name: "list_saved_replies",
    description: "الردود المحفوظة القابلة للتحرير (نسخ/إدراج فقط — ما تُرسل تلقائياً).",
    schema: z.object({ intent: z.string().optional() }),
    handler: async (a) => (await import("@/lib/services/saved-replies")).listSavedReplies(a),
  },
  {
    name: "upsert_saved_reply",
    description: "إنشاء/تحديث رد محفوظ. يحتاج إذن كتابة النمو.",
    schema: z.object({ id: z.string().optional(), label: z.string().optional(), body: z.string().optional(), intent: z.string().nullable().optional(), active: z.boolean().optional() }),
    handler: async (a) => {
      const svc = await import("@/lib/services/saved-replies");
      return a.id ? svc.updateSavedReply(a.id, a) : svc.createSavedReply({ label: a.label ?? "", body: a.body ?? "", intent: a.intent });
    },
  },
  {
    name: "delete_saved_reply",
    description: "حذف رد محفوظ. يحتاج إذن كتابة النمو.",
    schema: z.object({ id: z.string() }),
    handler: async (a) => (await import("@/lib/services/saved-replies")).deleteSavedReply(a.id),
  },
  {
    name: "search_inbox",
    description: "بحث الوارد بفلاتر نية الرد والتصنيف والحالة والصندوق، مع عدّادات.",
    schema: z.object({ q: z.string().optional(), intent: z.string().optional(), classification: z.string().optional(), state: z.string().optional(), take: z.number().int().min(1).max(100).optional() }),
    handler: async (a) => (await import("@/lib/services/emails")).searchInbox(a),
  },
  {
    name: "set_reply_intent",
    description: "تصحيح نية رد وارد وحفظها. يحتاج إذن كتابة النمو.",
    schema: z.object({ id: z.string(), intent: z.enum(["price", "meeting", "details", "not_now", "not_interested", "has_solution", "unknown"]) }),
    handler: async (a) => (await import("@/lib/services/emails")).setReplyIntent(a.id, a.intent, "mcp"),
  },
  {
    name: "get_pipeline_forecast",
    description: "توقع Pipeline مفسر لكل مرحلة (احتمال وقيمة مرجحة).",
    schema: z.object({ campaignId: z.string().optional() }),
    handler: async (a) => (await import("@/lib/services/pipeline")).getPipelineForecast(a),
  },
  {
    name: "move_opportunity_stage",
    description: "نقل مرحلة فرصة بإجراء واضح وسجل نشاط. يحتاج إذن كتابة النمو؛ قواعد إغلاق Won/Lost قائمة.",
    schema: z.object({ opportunityId: z.string(), status: z.string(), nextAction: z.string().optional(), followupAt: z.string().nullable().optional(), outcomeReason: z.string().optional(), dealValueSar: z.number().optional() }),
    handler: async (a) => (await import("@/lib/services/pipeline")).moveOpportunityStage(a.opportunityId, a.status, { ...a, by: "mcp", source: "mcp" }),
  },
  {
    name: "get_booking_slots",
    description: "مواعيد الحجز المتاحة من إعدادات الأيام/الساعات/المنطقة الزمنية مع منع التعارض.",
    schema: z.object({ slug: z.string().optional() }),
    handler: async (a) => (await import("@/lib/services/booking")).getAvailableSlots(a.slug ?? "meeting"),
  },
  {
    name: "update_booking_settings",
    description: "تحديث إعدادات الحجز (تفعيل/مدة/أيام وساعات/منطقة زمنية). يحتاج إذن كتابة النمو.",
    schema: z.object({ slug: z.string().optional(), enabled: z.boolean().optional(), title: z.string().optional(), durationMinutes: z.number().optional(), bufferMinutes: z.number().optional(), minNoticeHours: z.number().optional(), maxDaysAhead: z.number().optional(), timezone: z.string().optional(), weeklyHours: z.record(z.array(z.tuple([z.string(), z.string()]))).optional() }),
    handler: async (a) => (await import("@/lib/services/booking")).updateBookingSettings(a.slug ?? "meeting", a),
  },
  {
    name: "validate_journey",
    description: "تحقق كامل من مسار قبل الحفظ برسائل عربية لكل خطأ، ومحاكاة عميل محتمل افتراضي اختيارياً عبر events.",
    schema: z.object({ journey: z.object({ enabled: z.boolean().optional(), steps: z.array(z.any()).optional() }), events: z.array(z.enum(["opened", "clicked", "replied", "bounced", "booked", "none"])).optional() }),
    handler: async (a) => {
      const { validateJourney, simulateJourney } = await import("@/lib/growth-complete");
      return { validation: validateJourney(a.journey as any), simulation: a.events ? simulateJourney(a.journey as any, a.events) : undefined };
    },
  },
  {
    name: "save_journey",
    description: "حفظ مسار حملة بعد تحقق كامل. يحتاج إذن كتابة النمو؛ حدود الإرسال والنافذة وأوضاع الاعتماد ما تتغير.",
    schema: z.object({ campaignId: z.string(), journey: z.object({ enabled: z.boolean().optional(), steps: z.array(z.any()).optional() }) }),
    handler: async (a) => (await import("@/lib/services/journey-builder")).saveJourney(a.campaignId, a.journey as any, "mcp"),
  },
  {
    name: "get_conversion_report",
    description: "تقارير تحويل: زيارات صفحات العرض ← عملاء ← مشتركون مؤكدون ← حجوزات، وبحسب UTM.",
    schema: z.object({ days: z.number().int().min(1).max(365).optional() }),
    handler: async (a) => (await import("@/lib/services/subscribers")).conversionReport(a.days ?? 30),
  },
  {
    name: "list_trigger_rules",
    description: "قواعد المحفزات السعودية مع مصدر كل قاعدة صراحة (existing/manual/webhook). لا مصدر سجل/مناقصات حي — بيانات موجودة أو يدوية أو webhook فقط.",
    schema: z.object({}),
    handler: async () => (await import("@/lib/services/triggers")).listTriggerRules(),
  },
  {
    name: "upsert_trigger_rule",
    description: "إنشاء/تحديث قاعدة محفز سعودي بمصدر صريح. يحتاج إذن كتابة النمو.",
    schema: z.object({ id: z.string().optional(), name: z.string().optional(), kind: z.enum(["cr_expiry", "license_expiry", "tender_match", "new_branch"]).optional(), source: z.enum(["existing", "manual", "webhook"]).optional(), withinDays: z.number().optional(), action: z.enum(["task", "opportunity"]).optional(), intervalHours: z.number().optional(), enabled: z.boolean().optional() }),
    handler: async (a) => {
      const svc = await import("@/lib/services/triggers");
      return a.id ? svc.updateTriggerRule(a.id, a) : svc.createTriggerRule({ name: a.name ?? "", kind: a.kind ?? "cr_expiry", source: a.source, withinDays: a.withinDays, action: a.action, intervalHours: a.intervalHours, enabled: a.enabled });
    },
  },
  {
    name: "evaluate_trigger_rule",
    description: "تقييم قاعدة محفز الآن وتحويل النتائج لمهمة/فرصة. يحتاج إذن كتابة النمو.",
    schema: z.object({ id: z.string() }),
    handler: async (a) => (await import("@/lib/services/triggers")).evaluateTriggerRule(a.id),
  },
  {
    name: "list_webhook_endpoints",
    description: "نقاط Webhook الصادرة وحالتها (الأسرار مقنّعة دايم).",
    schema: z.object({}),
    handler: async () => (await import("@/lib/services/webhooks-out")).listWebhookEndpoints(),
  },
  {
    name: "create_webhook_endpoint",
    description: "إنشاء نقطة Webhook صادرة (يُولّد سر توقيع ويُعرض مرة وحدة). يحتاج إذن كتابة النمو.",
    schema: z.object({ name: z.string(), url: z.string(), events: z.array(z.string()).optional() }),
    handler: async (a) => (await import("@/lib/services/webhooks-out")).createWebhookEndpoint(a),
  },
  {
    name: "list_connectors",
    description: "حالة الموصلات (Brevo/HubSpot/Zoho/هاتف/تقويم) مقنّعة الأسرار، ووضعها التجريبي/الحي.",
    schema: z.object({}),
    handler: async () => (await import("@/lib/services/connectors")).listConnectors(),
  },
  {
    name: "get_whatsapp_settings",
    description: "إعدادات واتساب: الوضع (يدوي افتراضياً/تجريبي/حي) والمزود (Meta أساسي، 360dialog بديل) بحالة مقنّعة. التفعيل الحي بقرار المالك وبيانات حسابه فقط.",
    schema: z.object({}),
    handler: async () => (await import("@/lib/services/whatsapp-provider")).getWhatsAppSettings(),
  },
  {
    name: "log_call",
    description: "تسجيل مكالمة على الخط الزمني مع نتيجة ومتابعة وتفريغ/ملخص اختياري. يحتاج إذن كتابة النمو.",
    schema: z.object({ phone: z.string(), companyId: z.string().optional(), opportunityId: z.string().optional(), outcome: z.string().optional(), status: z.string().optional(), durationSec: z.number().optional(), summary: z.string().optional(), transcript: z.string().optional(), nextAction: z.string().optional() }),
    handler: async (a) => (await import("@/lib/services/phone")).logCall(a),
  },

  // ── Corrections backend (2026-12-29): recipient gate, structural
  // requeue, test-data flag, dispatcher control. Reads are free; writes
  // that can cause sending or change data classification require the
  // owner's growth-write permission; stopping the dispatcher is always
  // allowed (fail-safe), starting it requires the scheduling permission.
  {
    name: "verify_recipient_email",
    description: "بوابة تحقق البريد قبل الإرسال لعنوان واحد: صيغة، قائمة ممنوعين (عنوان/نطاق)، ارتداد/شكوى سابقة للعنوان، حظر نطاق مرتد متكرر، وMX (NXDOMAIN المؤكد فقط يمنع؛ تعذر DNS لا يمنع). ترجع الأسباب والشرح العربي والخطوة التالية. قراءة فقط.",
    schema: z.object({ email: z.string() }),
    handler: async (a) => (await import("@/lib/services/email-gate")).verifyRecipientBeforeSend(a.email),
  },
  {
    name: "get_bounce_guard",
    description: "حالة قاعدة إيقاف الإرسال التلقائي إذا ارتفعت الرسائل المرتدة أو الشكاوى: الإعدادات اللي اختارها المالك من المنصة، والأرقام الحالية، ووش الموقوف بالضبط، والسبب والخطوة التالية بلغة واضحة.",
    schema: z.object({}),
    handler: async () => (await import("@/lib/services/email-gate")).getBounceGuardState(),
  },
  {
    name: "list_structural_failures",
    description: "الرسائل الفاشلة بنيوياً عند مزود البريد (نطاق غير موثق/مفتاح/حساب) — ما طلعت أصلاً وقابلة لإعادة الإدراج بعد إصلاح السبب، مع الخطأ الأصلي وسبب المنع إن وجد لكل رسالة.",
    schema: z.object({ campaignId: z.string().optional(), limit: z.number().int().min(1).max(500).optional() }),
    handler: async (a) => (await import("@/lib/services/requeue")).listStructuralFailures(a),
  },
  {
    name: "requeue_structural_failures",
    description: "إعادة إدراج الرسائل الفاشلة بنيوياً إلى معتمدة ليرسلها الإرسال التلقائي ضمن حدود المالك ونافذته — بلا حذف، بلا تكرار خطوة/عميل محتمل، وبلا احتساب الفشل الأصلي ضمن حد اليوم أو التهدئة. dryRun=true للمعاينة. يحتاج إذن كتابة النمو.",
    schema: z.object({
      emailIds: z.array(z.string()).max(500).optional(),
      campaignId: z.string().optional(),
      limit: z.number().int().min(1).max(500).optional(),
      dryRun: z.boolean().optional(),
    }),
    handler: async (a) => {
      if (!a.dryRun) {
        const perms = await getMcpPermissions();
        if (!perms.allowGrowthWrites) {
          throw new Error("ممنوع عبر MCP افتراضياً: إعادة إدراج رسائل فاشلة. فعّل إذن «كتابة أدوات النمو» من الإعدادات ← ربط الذكاء الاصطناعي، أو نفّذها من الواجهة. لم يُحفظ أي تغيير.");
        }
      }
      return (await import("@/lib/services/requeue")).requeueStructuralFailures({ ...a, by: "mcp" });
    },
  },
  {
    name: "set_company_test_flag",
    description: "وسم عميل محتمل كبيانات اختبار أو إزالة الوسم يدوياً. الموسوم يخرج من الإحصائيات والعدّادات والساخنين والتقارير والمتابعات والطوابير افتراضياً (فرصه ورسائله ترث الوسم عبره) بلا حذف. يحتاج إذن كتابة النمو.",
    schema: z.object({ companyId: z.string(), isTest: z.boolean(), reason: z.string().optional() }),
    handler: async (a) => {
      const perms = await getMcpPermissions();
      if (!perms.allowGrowthWrites) {
        throw new Error("ممنوع عبر MCP افتراضياً: تغيير وسم بيانات الاختبار. فعّل إذن «كتابة أدوات النمو» من الإعدادات ← ربط الذكاء الاصطناعي، أو نفّذه من الواجهة.");
      }
      const c = await (await import("@/lib/services/test-data")).setCompanyTestFlag(a.companyId, a.isTest, "mcp", a.reason);
      return { id: c.id, isTest: (c as any).isTest, isTestReason: (c as any).isTestReason };
    },
  },
  {
    name: "tag_known_test_data",
    description: "وسم محافظ للبيانات القائمة المعروفة كاختبار: اسم فيه اختبار/test، أو بريد مالك معروف في بيانات العميل المحتمل أو ردوده. بلا حذف، ولا يعيد وسم ما أزال المالك وسمه يدوياً. dryRun=true للمعاينة. الكتابة تحتاج إذن كتابة النمو.",
    schema: z.object({ dryRun: z.boolean().optional() }),
    handler: async (a) => {
      if (!a.dryRun) {
        const perms = await getMcpPermissions();
        if (!perms.allowGrowthWrites) {
          throw new Error("ممنوع عبر MCP افتراضياً: وسم بيانات الاختبار. استخدم dryRun=true للمعاينة، أو فعّل إذن «كتابة أدوات النمو» من الإعدادات.");
        }
      }
      return (await import("@/lib/services/test-data")).tagKnownTestData({ dryRun: a.dryRun, by: "mcp" });
    },
  },
  {
    name: "get_dispatcher_status",
    description: "حالة الإرسال التلقائي الحقيقية: المفتاح الرئيسي، والحد العام مقابل حدود كل حملة نشطة الفعلية (الأضيق يفوز)، حالة قاعدة إيقاف الإرسال عند ارتفاع الرسائل المرتدة أو الشكاوى وسبب أي توقف حالي، وآخر نبضة مجدول — مع شرح عربي للحالة. لا تقرأ حدود العام كأنها حدود حملة مخصصة.",
    schema: z.object({}),
    handler: async () => getDispatcherStatus(),
  },
  {
    name: "set_dispatcher",
    description: "تشغيل أو إيقاف الإرسال التلقائي بشكل موثوق: يقلب المفتاح الرئيسي فقط عبر مسار حفظ الجدولة ويرجع الحالة المقروءة بعد الحفظ؛ الحدود والنافذة والأيام ما تتغير. الإيقاف مسموح دائماً (أمان)؛ التشغيل يحتاج إذن تغيير حدود الجدولة من المالك.",
    schema: z.object({ enabled: z.boolean() }),
    handler: async (a) => {
      if (a.enabled) {
        const perms = await getMcpPermissions();
        if (!perms.allowSchedulingLimits) {
          throw new Error("ممنوع عبر MCP افتراضياً: تشغيل الإرسال التلقائي. فعّل إذن «تغيير وقت الإرسال وحدوده» من الإعدادات ← ربط الذكاء الاصطناعي، أو شغّله بنفسك من الواجهة. الإيقاف مسموح دائماً.");
        }
      }
      return setDispatcherEnabled(a.enabled, "mcp");
    },
  },
  {
    name: "run_dispatcher_tick",
    description: "تشغيل دورة إرسال تلقائي واحدة الآن: المتابعات والرسائل الأخيرة والمعتمدة وإعادة المحاولات المستحقة، كلها ضمن وقت الإرسال والحدود وقواعد الإيقاف. إن كان المفتاح الرئيسي واقفاً ترجع الحالة بلا إرسال.",
    schema: z.object({}),
    handler: async () => {
      const status = await getDispatcherStatus();
      if (!status.masterAutoSend) {
        return { ran: false, reason: "dispatcher_stopped", stateAr: status.stateAr, status };
      }
      const { runDueJourney } = await import("@/lib/services/journey");
      const result = await runDueJourney();
      return { ran: true, result, status: await getDispatcherStatus() };
    },
  },

];

export const toolMap = new Map(tools.map((t) => [t.name, t]));

/** Validate + run a tool, logging the real operation. */
export async function runTool(name: string, rawArgs: unknown, ctx: ToolContext) {
  const tool = toolMap.get(name);
  if (!tool) throw new Error(`unknown tool: ${name}`);
  const parsed = tool.schema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    await logOperation({
      tool: name,
      source: ctx.source,
      status: "error",
      summary: `رفض إدخال غير صالح: ${name}`,
      detail: { issues: parsed.error.issues },
    });
    throw new Error(`invalid arguments: ${parsed.error.issues.map((i) => i.path.join(".") + " " + i.message).join("; ")}`);
  }
  // Wave 5 MCP permission guard — server-side, audit-logged. By default MCP
  // cannot change scheduling limits / campaign mode / campaign status /
  // journey rules; the owner toggles each in Settings. Blocked calls save
  // nothing (the handler never runs).
  if (ctx.source === "mcp" && (name === "upsert_campaign" || name === "update_settings" || guardedAttempts(name, parsed.data as any, null).length > 0)) {
    const args = parsed.data as Record<string, any>;
    let before: Record<string, any> | null = null;
    if (name === "upsert_campaign" && args.id) {
      before = await prisma.campaign.findUnique({ where: { id: args.id } });
    } else if (name === "update_settings") {
      before = (await getSettings()) as unknown as Record<string, any>;
    }
    const attempts = guardedAttempts(name, args, before);
    if (attempts.length) {
      const perms = await getMcpPermissions();
      const blocked = blockedAttempts(perms, attempts);
      if (blocked.length) {
        await logOperation({
          tool: "mcp.guard",
          source: "mcp",
          status: "error",
          summary: `حُجب تغيير عبر MCP: ${blocked.map((b) => b.label).join("، ")} (${name})`,
          detail: { tool: name, blocked: blocked.map((b) => b.field) },
        });
        throw new Error(guardErrorMessage(blocked));
      }
      await logOperation({
        tool: "mcp.guard",
        source: "mcp",
        status: "ok",
        summary: `تغيير محروس مسموح بإذن المالك: ${attempts.map((a) => a.label).join("، ")} (${name})`,
        detail: { tool: name, fields: attempts.map((a) => a.field) },
      });
    }
  }
  try {
    const result = await tool.handler(parsed.data, ctx);
    await logOperation({
      tool: name,
      source: ctx.source,
      status: "ok",
      summary: `تنفيذ ${name}`,
      detail: { args: parsed.data },
    });
    return result;
  } catch (e: any) {
    await logOperation({
      tool: name,
      source: ctx.source,
      status: "error",
      summary: `خطأ في ${name}: ${e?.message ?? "unknown"}`,
      detail: { args: parsed.data },
    });
    throw e;
  }
}
