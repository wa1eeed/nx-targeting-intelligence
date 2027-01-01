import { Sparkles, Eye, Scale, BookCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getSettings } from "@/lib/services/settings";
import { pendingLessonCount } from "@/lib/lessons";
import { InstructionsInbox } from "./instructions-inbox";

export const dynamic = "force-dynamic";

/**
 * تعليمات واردة — معالج التطوير الذكي (owner 2027-01-01): قسم مستقل
 * بارز، مو داخل الإعدادات، لأنها تعليمات واردة تنتظر قرار المالك.
 * الشارة بجانبها في القائمة = عدد ما يحتاج قراره.
 */
export default async function InstructionsPage() {
  const settings: any = await getSettings().catch(() => ({}));
  const learnings = Array.isArray(settings.learnings) ? settings.learnings : [];
  const pending = pendingLessonCount(learnings);
  return (
    <div className="animate-in space-y-6">
      {/* لوحة بتدرج أخضر مزرق — مستلهمة من Figma، نفس العناصر */}
      <section className="overflow-hidden rounded-[22px] bg-gradient-to-l from-[#046077] via-[#075a72] to-[#0b3556] p-5 text-white shadow-md sm:p-7" aria-label="تعليمات واردة">
        <div className="[&_h1]:text-white [&_p]:text-white/85 [&_.bg-accent]:bg-transparent [&_.bg-accent]:text-white">
          <PageHeader
            icon={<Sparkles className="size-5" />}
            title="تعليمات واردة"
            description="معالج التطوير الذكي: المنصة تراقب نتائج شغلها وتقترح تعليمات تحسين بمصدرها، وقرارك وحده يخليها قواعد تمشي على حملاتك."
            action={pending ? (
              <span className="rounded-full bg-amber-400/25 px-3.5 py-1.5 text-sm font-bold tabular-nums text-amber-100 ring-1 ring-amber-300/50">
                {pending} تنتظر قرارك
              </span>
            ) : undefined}
          />
        </div>

      <ol className="grid gap-3 sm:grid-cols-3" aria-label="كيف تشتغل التعليمات الواردة">
        {[
          { icon: Eye, title: "1. المنصة تلاحظ", text: "من نتيجة حقيقية: رد، نقر، اجتماع، أو رفض، تقترح تعليمة بمصدرها وتاريخها." },
          { icon: Scale, title: "2. أنت تقرر", text: "المقترحة ما تنطبق على أي شي وهي تنتظرك هنا. تعتمدها أو ترفضها أو تعدل نصها." },
          { icon: BookCheck, title: "3. المعتمدة تمشي", text: "تدخل قواعد الرسائل والإرسال ويقرأها الذكاء قبل الاستهداف وكتابة الرسائل. تعديلها وإلغاؤها من هذي الصفحة." },
        ].map((s) => (
          <li key={s.title} className="rounded-[18px] border border-white/20 bg-white/10 p-4 text-white backdrop-blur transition hover:bg-white/20">
            <s.icon className="mb-2 size-6 text-white" strokeWidth={1.7} aria-hidden />
            <h2 className="text-sm font-extrabold">{s.title}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-white/80">{s.text}</p>
          </li>
        ))}
      </ol>
      </section>

      <InstructionsInbox initial={learnings} />
    </div>
  );
}
