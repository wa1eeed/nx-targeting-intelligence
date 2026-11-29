import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // --- Settings singleton ---
  await prisma.setting.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      companyProfile: {
        legalName: "NX Solutions",
        about: "شركة حلول تقنية وخدمات أعمال متخصصة في أنظمة إدارة العمليات واللوجستيات.",
        website: "https://nx.sa",
        email: "sales@nx.sa",
      },
      products: [
        {
          name: "نظام إدارة الشحنات",
          summary: "منصة لإدارة الشحنات وتتبعها وتحسين كفاءة التوصيل.",
          idealFor: "شركات اللوجستيات والتوصيل",
        },
        {
          name: "نظام إدارة العمليات",
          summary: "أتمتة العمليات التشغيلية ولوحات المتابعة.",
          idealFor: "الشركات المتوسطة والكبيرة",
        },
      ],
      pricing: [
        { product: "نظام إدارة الشحنات", plan: "أساسي", price: "من 2500 ريال/شهر" },
      ],
      idealCustomers: [
        { product: "نظام إدارة الشحنات", profile: "شركات لوجستية سعودية 20-200 موظف" },
      ],
      claudeGeneralInstructions:
        "اعمل كمحلل استهداف وتسويق لشركة NX Solutions. ابدأ كل مهمة بقراءة الإعدادات والحملات النشطة والمهام المعلقة عبر MCP. سجّل كل نتيجة فعلية في المنصة.",
      researchPolicy:
        "ابحث في مصادر عامة موثوقة فقط. سجّل مصدر كل معلومة وتاريخها. لا تخترع بيانات غير متوفرة.",
      marketingPolicy:
        "لا ترسل أي رسالة قبل اعتمادها. خصّص المحتوى حسب نشاط الشركة واحتياجها وخدمات NX وأسعارها المعتمدة. تحقق من أهلية المستلم.",
      followupPolicy:
        "تابع الفرص المؤهلة وفق موعد المتابعة. حلّل الأداء وسجّل الدروس المكتسبة بعد كل جولة.",
      learnings: [],
      operationLimits: { maxCompaniesPerRun: 15, maxEmailsPerDay: 20, researchDepth: "standard" },
      mcpSettings: { enabled: true },
      resendSettings: { configured: false },
    },
  });

  // --- A sample campaign (idempotent by name) ---
  const existing = await prisma.campaign.findFirst({
    where: { name: "استهداف شركات اللوجستيات السعودية" },
  });
  if (!existing) {
    await prisma.campaign.create({
      data: {
        name: "استهداف شركات اللوجستيات السعودية",
        objective: "بيع نظام إدارة الشحنات لشركات اللوجستيات متوسطة الحجم.",
        product: "نظام إدارة الشحنات",
        targetDescription: "شركات لوجستية وتوصيل سعودية بحجم 20-200 موظف.",
        geoMarket: "السعودية",
        targetingCriteria: "لديها عمليات توصيل يومية، نمو حديث، أو توسع جغرافي.",
        needSignals: "توظيف في العمليات، شكاوى تتبع الشحنات، توسع في المدن.",
        exclusionCriteria: "الشركات التي تملك نظاماً حديثاً بالفعل.",
        preferredSources: "المواقع الرسمية، لينكدإن، الأخبار التجارية.",
        minQualification: 60,
        companiesPerRun: 10,
        priority: "High",
        status: "Active",
        mode: "ManualApproval",
      },
    });
  }

  console.log("[seed] done");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
