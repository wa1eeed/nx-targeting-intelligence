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
      <PageHeader
        icon={<Sparkles className="size-5" />}
        title="تعليمات واردة"
        description="معالج التطوير الذكي: المنصة تراقب نتائج شغلها وتقترح تعليمات تحسين بمصدرها، وقرارك وحده يخليها قواعد تمشي على حملاتك."
        action={pending ? (
          <span className="rounded-full bg-amber-500/15 px-3 py-1.5 text-sm font-bold tabular-nums text-amber-700 dark:text-amber-300">
            {pending} تنتظر قرارك
          </span>
        ) : undefined}
      />

      <ol className="grid gap-3 sm:grid-cols-3" aria-label="كيف تشتغل التعليمات الواردة">
        {[
          { icon: Eye, title: "١. المنصة تلاحظ", text: "من نتيجة حقيقية: رد، نقر، اجتماع، أو رفض، تقترح تعليمة بمصدرها وتاريخها." },
          { icon: Scale, title: "٢. أنت تقرر", text: "المقترحة ما تنطبق على أي شي وهي تنتظرك هنا. تعتمدها أو ترفضها أو تعدل نصها." },
          { icon: BookCheck, title: "٣. المعتمدة تمشي", text: "تدخل قواعد الرسائل والإرسال ويقرأها الذكاء قبل الاستهداف وكتابة الرسائل. تعديلها وإلغاؤها من هذي الصفحة." },
        ].map((s) => (
          <li key={s.title} className="rounded-2xl border border-border/70 bg-card p-4">
            <s.icon className="mb-2 size-5 text-primary" />
            <h2 className="text-sm font-extrabold">{s.title}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>

      <InstructionsInbox initial={learnings} />
    </div>
  );
}
