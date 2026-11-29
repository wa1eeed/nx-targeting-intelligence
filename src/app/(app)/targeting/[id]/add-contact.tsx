"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { saveContactAction } from "@/lib/actions/companies";

export function AddContact({ companyId }: { companyId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Plus className="size-4" />جهة اتصال</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>إضافة جهة اتصال</DialogTitle></DialogHeader>
        <form
          action={async (fd) => { await saveContactAction(fd); setOpen(false); }}
          className="grid grid-cols-2 gap-3"
        >
          <input type="hidden" name="companyId" value={companyId} />
          <Field label="الاسم"><Input name="name" required /></Field>
          <Field label="المسمى الوظيفي"><Input name="title" /></Field>
          <Field label="القسم"><Input name="department" /></Field>
          <Field label="البريد المهني"><Input name="email" dir="ltr" type="email" /></Field>
          <Field label="الجوال"><Input name="mobile" dir="ltr" /></Field>
          <Field label="واتساب"><Input name="whatsapp" dir="ltr" /></Field>
          <div className="col-span-2">
            <Field label="رابط الملف المهني" hint="لينكدإن أو صفحة تعريف."><Input name="profileUrl" dir="ltr" /></Field>
          </div>
          <div className="col-span-2 pt-1"><Button type="submit">حفظ</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
