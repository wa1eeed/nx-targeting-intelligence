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
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <Select name="type" className="w-full">
          <option value="Research">بحث عن عملاء محتملين</option>
          <option value="Marketing">كتابة وإرسال رسائل</option>
          <option value="Followup">متابعة وقراءة نتائج</option>
          <option value="Enrichment">تكملة بيانات العملاء المحتملين</option>
          <option value="Custom">مخصص</option>
        </Select>
        <Select name="priority" className="w-full">
          <option value="Medium">أولوية متوسطة</option>
          <option value="High">أولوية عالية</option>
          <option value="Urgent">عاجلة</option>
          <option value="Low">منخفضة</option>
        </Select>
        {campaigns.length ? (
          <Select name="campaignId" className="w-full">
            <option value="">بدون ربط بحملة</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        ) : null}
        <Submit />
      </div>
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        يقرأ الذكاء الاصطناعي المهمة في تشغيله الجاي، وتظهر النتيجة هنا. إضافتها ما تشغّله فوراً.
      </p>
    </form>
  );
}
