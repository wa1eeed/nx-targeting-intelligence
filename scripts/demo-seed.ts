/**
 * Demo seed for local visual QA only. Refuses to run unless DEMO_SEED=1 and
 * DATABASE_URL points at localhost. Never touches production.
 * Usage: DEMO_SEED=1 DATABASE_URL=postgresql://...@localhost:... npx tsx scripts/demo-seed.ts
 */
import { PrismaClient } from "@prisma/client";

const url = process.env.DATABASE_URL ?? "";
if (process.env.DEMO_SEED !== "1" || !/localhost|127\.0\.0\.1/.test(url)) {
  console.error("demo-seed: refused (needs DEMO_SEED=1 and a localhost DATABASE_URL)");
  process.exit(1);
}
const prisma = new PrismaClient();
const day = 86400000;
const ago = (d: number, h = 0) => new Date(Date.now() - d * day - h * 3600000);
const ahead = (d: number) => new Date(Date.now() + d * day);

const COMPANIES = [
  ["demo-c1", "شركة البناء الحديث للمقاولات", "Modern Building Contracting", "مقاولات", "مقاولات عامة ومبانٍ", "الرياض", 88],
  ["demo-c2", "مجموعة الخليج للإنشاءات", "Gulf Construction Group", "مقاولات", "إنشاءات وطرق", "الدمام", 82],
  ["demo-c3", "شركة الأفق للمقاولات", "Horizon Contracting", "مقاولات", "تشطيبات وترميم", "جدة", 76],
  ["demo-c4", "مجمع النور الطبي", "Alnoor Medical Complex", "عيادات", "مجمع عيادات تخصصية", "الرياض", 91],
  ["demo-c5", "عيادات الشفاء التخصصية", "Alshifa Clinics", "عيادات", "أسنان وجلدية", "الخبر", 79],
  ["demo-c6", "شركة رواد التطوير العقاري", "Rowad Development", "عقار", "تطوير سكني", "الرياض", 71],
  ["demo-c7", "مصنع الجزيرة للصناعات", "Aljazira Industries", "صناعة", "منتجات معدنية", "الجبيل", 68],
  ["demo-c8", "شركة الساحل للخدمات اللوجستية", "Alsahel Logistics", "لوجستيات", "نقل وتخزين", "جدة", 74],
  ["demo-c9", "مكتب المهندس الاستشاري", "Consulting Engineers Office", "هندسة", "استشارات هندسية", "الرياض", 65],
  ["demo-c10", "شركة تقنية المستقبل", "Future Tech Co", "تقنية", "حلول برمجية", "الرياض", 60],
  ["demo-c11", "مجموعة الضيافة العربية", "Arabian Hospitality", "ضيافة", "فنادق ومطاعم", "مكة", 63],
  ["demo-c12", "شركة الواحة للتجارة", "Alwaha Trading", "تجارة", "مواد بناء", "القصيم", 70],
] as const;

async function main() {
  await prisma.setting.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton", companyProfile: { legalName: "NX Solutions", website: "https://nx.sa", email: "sales@nx.sa" } },
  });

  const journey = {
    enabled: true,
    steps: [
      { id: "s1", name: "متابعة بعد النقر", channel: "email", trigger: { on: "clicked" }, action: "queue", delayDays: 1,
        subject: "شفت صفحة التفاصيل؟", body: "حياك الله، لاحظنا اطلاعك على التفاصيل ويسعدنا مكالمة قصيرة.",
        ab: { enabled: true, splitPercentB: 50, subjectB: "مكالمة قصيرة هذا الأسبوع؟", bodyB: "حياك الله، نقدر نعرض لك النظام على نشاطكم في مكالمة قصيرة." } },
      { id: "s2", name: "اتصال بالمهتم", channel: "call", trigger: { on: "clicked" }, action: "queue", delayDays: 2, script: "عرّف بنفسك واذكر اطلاعه على صفحة التفاصيل واقترح مكالمة 15 دقيقة." },
      { id: "s3", name: "رسالة إغلاق", channel: "email", trigger: { on: "no_reply", afterDays: 7 }, action: "auto_send", delayDays: 7,
        subject: "آخر متابعة منا", body: "حياك الله، هذه آخر متابعة، ويسعدنا خدمتك متى ما احتجت." },
    ],
  };
  const camp = await prisma.campaign.upsert({
    where: { id: "demo-camp1" },
    update: { journey },
    create: { id: "demo-camp1", name: "المقاولون — موقع ذكي", status: "Active", mode: "RestrictedAutoSend",
      product: "Business Hub", targetDescription: "شركات مقاولات مسجلة", dailyEmailLimit: 100,
      sendWindowStart: "07:00", sendWindowEnd: "15:00", journey },
  });
  await prisma.campaign.upsert({
    where: { id: "demo-camp2" },
    update: {},
    create: { id: "demo-camp2", name: "مجمعات عيادات متعددة الفروع", status: "Active", mode: "ManualApproval", product: "Business Hub" },
  });

  const stages = ["Replied", "Meeting", "Quote", "New", "Contacted", "Won", "Lost", "Replied", "Contacted", "New", "Contacted", "Quote"];
  for (let i = 0; i < COMPANIES.length; i++) {
    const [id, nameAr, nameEn, sector, activity, city, fit] = COMPANIES[i];
    await prisma.company.upsert({
      where: { id },
      update: {},
      create: { id, nameAr, nameEn, sector, activity, city, country: "السعودية", fitScore: fit,
        email: `info@${id}.example.sa`, phone: `+96611${1000000 + i}`, mobile: `+96655${1000000 + i}`,
        whatsapp: `+96655${1000000 + i}`, website: `https://${id}.example.sa`, domain: `${id}.example.sa`,
        dataCompleteness: 55 + (i % 5) * 10, discoveredAt: ago(20 - i) },
    });
    await prisma.contact.upsert({
      where: { id: `${id}-p1` }, update: {},
      create: { id: `${id}-p1`, companyId: id, name: ["أبو فهد", "سارة العتيبي", "محمد الشمري", "نورة القحطاني"][i % 4],
        title: ["المدير العام", "مديرة التسويق", "مدير العمليات", "مديرة التطوير"][i % 4],
        email: `person@${id}.example.sa`, mobile: `+96655${2000000 + i}`, verifiedAt: ago(10) },
    });
    const oppId = `${id}-opp`;
    await prisma.opportunity.upsert({
      where: { id: oppId }, update: {},
      create: { id: oppId, companyId: id, campaignId: i % 3 === 0 ? "demo-camp2" : camp.id,
        need: "موقع رسمي مدمج مع لوحة تحكم ذكية", status: stages[i] as never, qualificationScore: fit,
        nextAction: ["رد على استفسار السعر", "اجتماع تعريفي", "إرسال العرض النهائي", "أول رسالة"][i % 4],
        followupAt: ahead(i % 5), dealValue: stages[i] === "Won" ? 490000 : null, estimatedValue: 4900,
        journeyStatus: stages[i] === "Lost" ? "stopped" : "active" },
    });
    // outbound history across 30 days with opens/clicks/bounces
    for (let k = 0; k < 6; k++) {
      const sentAt = ago(28 - k * 4 - (i % 3), i % 6);
      const clicked = (i + k) % 4 === 0, opened = clicked || (i + k) % 2 === 0, bounced = i === 9 && k === 0;
      await prisma.emailMessage.upsert({
        where: { id: `${id}-m${k}` }, update: {},
        create: { id: `${id}-m${k}`, companyId: id, opportunityId: oppId, campaignId: camp.id,
          toEmail: `info@${id}.example.sa`, subject: k === 0 ? `موقع ${nameAr} الرسمي` : "متابعة قصيرة",
          body: "حياك الله، نوفر موقع إلكتروني رسمي مدمج مع النظام و لوحة التحكم الذكية.",
          status: bounced ? "Bounced" : "Sent", sentAt, approvedAt: sentAt,
          openedAt: opened && !bounced ? new Date(sentAt.getTime() + 3600000) : null,
          clickedAt: clicked && !bounced ? new Date(sentAt.getTime() + 5400000) : null,
          bouncedAt: bounced ? sentAt : null, journeyStepId: k === 0 ? null : `demo-step-${k}`,
          ...({ abVariant: k > 0 ? ((i + k) % 2 === 0 ? "A" : "B") : null } as object) },
      });
    }
    if (["Replied", "Meeting", "Quote"].includes(stages[i])) {
      await prisma.emailMessage.upsert({
        where: { id: `${id}-reply` }, update: {},
        create: { id: `${id}-reply`, direction: "Inbound", companyId: id, opportunityId: oppId, campaignId: camp.id,
          toEmail: "sales@nx.sa", fromEmail: `info@${id}.example.sa`, subject: "Re: موقعكم الرسمي",
          body: ["كم السعر ووش يشمل بالضبط؟", "نقدر نسوي مكالمة بكرة الصباح؟", "ارسل التفاصيل والعرض النهائي"][i % 3],
          status: "Received", receivedAt: ago(i % 4, 2), inReplyToId: `${id}-m0` },
      });
    }
    await prisma.activity.upsert({
      where: { id: `${id}-act` }, update: {},
      create: { id: `${id}-act`, type: "email", summary: `أرسلنا أول رسالة إلى ${nameAr}`, companyId: id, opportunityId: oppId, createdAt: ago(15 - i) },
    });
  }

  for (let t = 0; t < 8; t++) {
    await prisma.task.upsert({
      where: { id: `demo-task${t}` }, update: {},
      create: { id: `demo-task${t}`, type: t % 2 ? "Followup" : "Research", status: t < 5 ? "Pending" : "Completed",
        priority: t < 2 ? "High" : "Medium", campaignId: camp.id, opportunityId: `demo-c${t + 1}-opp`,
        instructions: ["اتصل بالشركة الساخنة واقترح مكالمة", "راجع رد العميل وجهز العرض", "تحقق من بيانات الشركة"][t % 3] },
    });
  }
  await prisma.landingPage.upsert({
    where: { id: "demo-lp1" }, update: {},
    create: { id: "demo-lp1", slug: "smart-business-website", title: "موقع عمل ذكي", status: "published",
      html: "<h1>موقعك يشتغل عنك</h1><p>موقع رسمي مدمج مع لوحة تحكم ذكية.</p>", views: 1240, campaignId: camp.id, publishedAt: ago(12) },
  });
  for (let l = 0; l < 5; l++) {
    await prisma.landingLead.upsert({
      where: { id: `demo-lead${l}` }, update: {},
      create: { id: `demo-lead${l}`, landingPageId: "demo-lp1", name: `مهتم ${l + 1}`, email: `lead${l}@example.sa`,
        phone: `+96655${3000000 + l}`, message: "أبغى أعرف التفاصيل والسعر", createdAt: ago(l) },
    });
  }
  for (let s = 0; s < 4; s++) {
    await prisma.socialPost.upsert({
      where: { id: `demo-sp${s}` }, update: {},
      create: { id: `demo-sp${s}`, platform: "tiktok", status: s < 2 ? "ready" : "draft",
        title: ["عدّاد العملية", "ما بعد البرمجة", "موقع يرد عنك", "تنبيه انتهاء السجل"][s],
        caption: "محتوى تجريبي للمعاينة", scheduledAt: ahead(s + 1) },
    });
  }
  console.log("demo seed done:", await prisma.company.count(), "companies,", await prisma.emailMessage.count(), "emails");
}
main().finally(() => prisma.$disconnect());
