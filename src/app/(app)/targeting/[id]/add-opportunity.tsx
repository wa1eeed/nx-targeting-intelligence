"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { saveOpportunityAction } from "@/lib/actions/companies";

export function AddOpportunity({ companyId }: { companyId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Plus className="size-4" />فرصة</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>تسجيل فرصة</DialogTitle></DialogHeader>
        <form
          action={async (fd) => { await saveOpportunityAction(fd); setOpen(false); }}
          className="space-y-3"
        >
          <input type="hidden" name="companyId" value={companyId} />
          <Field label="الاحتياج المحتمل"><Input name="need" required /></Field>
          <Field label="سبب الاستهداف"><Textarea name="targetingReason" rows={2} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="المنتج/الخدمة المناسبة"><Input name="product" /></Field>
            <Field label="درجة التأهيل (0-100)"><Input name="qualificationScore" type="number" min={0} max={100} defaultValue={60} /></Field>
            <Field label="الأولوية">
              <Select name="priority" defaultValue="Medium">
                <option value="Low">منخفضة</option>
                <option value="Medium">متوسطة</option>
                <option value="High">عالية</option>
                <option value="Urgent">عاجلة</option>
              </Select>
            </Field>
            <Field label="الحالة">
              <Select name="status" defaultValue="Qualified">
                <option value="New">جديدة</option>
                <option value="Qualified">مؤهلة</option>
                <option value="Contacted">تم التواصل</option>
                <option value="OnHold">معلقة</option>
              </Select>
            </Field>
          </div>
          <Field label="استراتيجية التواصل المقترحة"><Textarea name="outreachStrategy" rows={2} /></Field>
          <div className="pt-1"><Button type="submit">حفظ الفرصة</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
