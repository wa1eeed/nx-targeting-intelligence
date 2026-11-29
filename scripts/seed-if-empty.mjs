// Idempotent baseline seed: inserts the single Settings row only if none exists.
// Safe to run on every container boot.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.setting.findFirst();
  if (existing) {
    console.log("[seed] settings already present — skipping");
    return;
  }
  await prisma.setting.create({
    data: {
      id: "singleton",
      companyProfile: {
        legalName: "NX Solutions",
        about: "شركة حلول تقنية وخدمات أعمال.",
        website: "https://nx.sa",
      },
      products: [],
      pricing: [],
      idealCustomers: [],
      claudeGeneralInstructions:
        "اعمل كمحلل استهداف وتسويق لشركة NX Solutions. ابدأ كل مهمة بقراءة الإعدادات والحملات النشطة والمهام المعلقة عبر MCP.",
      researchPolicy: "ابحث في مصادر عامة موثوقة فقط. سجّل مصدر كل معلومة وتاريخها. لا تخترع بيانات.",
      marketingPolicy:
        "لا ترسل أي رسالة قبل اعتمادها. خصّص المحتوى حسب نشاط الشركة واحتياجها وخدمات NX وأسعارها المعتمدة.",
      followupPolicy: "تابع الفرص المؤهلة وفق موعد المتابعة. حلّل الأداء وسجّل الدروس المكتسبة.",
      learnings: [],
      operationLimits: {
        maxCompaniesPerRun: 15,
        maxEmailsPerDay: 20,
        researchDepth: "standard",
      },
      mcpSettings: { enabled: true },
      resendSettings: { configured: false },
    },
  });
  console.log("[seed] baseline settings created");
}

main()
  .catch((e) => {
    console.error("[seed] error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
