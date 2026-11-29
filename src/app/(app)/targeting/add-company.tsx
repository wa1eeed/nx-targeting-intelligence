"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { saveCompanyAction } from "@/lib/actions/companies";

export function AddCompany() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          إضافة شركة
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>إضافة شركة يدوياً</DialogTitle>
          <DialogDescription>
            عادةً يكتشف Claude الشركات تلقائياً. استخدم هذا للإضافة اليدوية. الاسم الإنجليزي مطلوب فقط.
          </DialogDescription>
        </DialogHeader>
        <form
          action={async (fd) => {
            await saveCompanyAction(fd);
            setOpen(false);
          }}
          className="grid grid-cols-2 gap-3"
        >
          <Field label="الاسم (إنجليزي)">
            <Input name="nameEn" required />
          </Field>
          <Field label="الاسم (عربي)">
            <Input name="nameAr" />
          </Field>
          <Field label="القطاع">
            <Input name="sector" />
          </Field>
          <Field label="المدينة">
            <Input name="city" />
          </Field>
          <Field label="الدولة">
            <Input name="country" defaultValue="السعودية" />
          </Field>
          <Field label="الموقع الإلكتروني">
            <Input name="website" dir="ltr" placeholder="example.com" />
          </Field>
          <Field label="بريد المبيعات">
            <Input name="salesEmail" dir="ltr" type="email" />
          </Field>
          <Field label="الهاتف">
            <Input name="phone" dir="ltr" />
          </Field>
          <div className="col-span-2 flex justify-start gap-2 pt-2">
            <Button type="submit">حفظ الشركة</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
