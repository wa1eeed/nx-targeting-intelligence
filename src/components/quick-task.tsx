"use client";
import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { createTaskAction } from "@/lib/actions/tasks";
import { Button } from "@/components/ui/button";
import { Textarea, Select } from "@/components/ui/input";
import { Send } from "lucide-react";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      <Send className="size-4" />
      {pending ? "جارٍ الحفظ..." : "إضافة تكليف"}
    </Button>
  );
}

export function QuickTask({ campaigns }: { campaigns: { id: string; name: string }[] }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      action={async (fd) => {
        await createTaskAction(fd);
        ref.current?.reset();
      }}
      className="space-y-3"
    >
      <Textarea
        name="instructions"
        required
        rows={3}
        placeholder="مثال: ابحث عن شركات لوجستية سعودية لديها مؤشرات احتياج لنظام إدارة الشحنات، وسجّل الفرص المؤهلة وجهّز استراتيجية التواصل."
      />
      <div className="flex flex-wrap items-center gap-2">
        <Select name="type" className="w-auto">
          <option value="Research">بحث عن شركات</option>
          <option value="Marketing">كتابة وإرسال رسائل</option>
          <option value="Followup">متابعة وقراءة نتائج</option>
          <option value="Enrichment">تكملة بيانات الشركات</option>
          <option value="Custom">مخصص</option>
        </Select>
        <Select name="priority" className="w-auto">
          <option value="Medium">أولوية متوسطة</option>
          <option value="High">أولوية عالية</option>
          <option value="Urgent">عاجلة</option>
          <option value="Low">منخفضة</option>
        </Select>
        {campaigns.length ? (
          <Select name="campaignId" className="w-auto">
            <option value="">بدون ربط بحملة</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        ) : null}
        <div className="flex-1" />
        <Submit />
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">
        سيقرأ Claude هذه المهمة عند تشغيل Cowork التالي (يدوياً أو مجدولاً)، ثم تظهر النتائج هنا. إضافة
        المهمة لا توقظ Claude فوراً.
      </p>
    </form>
  );
}
