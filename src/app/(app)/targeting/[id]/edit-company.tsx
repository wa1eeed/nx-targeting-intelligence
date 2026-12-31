"use client";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { saveCompanyAction } from "@/lib/actions/companies";

export function EditCompany({ company, trigger }: { company: any; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const c = company;
  const social = (c.socialLinks ?? {}) as Record<string, string>;
  const SectionTitle = ({ children }: { children: React.ReactNode }) => (
    <div className="col-span-2 text-xs font-semibold text-muted-foreground mt-2 pb-1 border-b border-border">
      {children}
    </div>
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline">
            <Pencil className="size-4" />
            تعديل الملف
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>تعديل ملف العميل المحتمل</DialogTitle>
          <DialogDescription>عدل بيانات العميل المحتمل وطرق التواصل معه. ونسبة اكتمال البيانات تنحسب من نفسها.</DialogDescription>
        </DialogHeader>
        <form
          action={async (fd) => {
            await saveCompanyAction(fd);
            setOpen(false);
          }}
          className="grid grid-cols-2 gap-3"
        >
          <input type="hidden" name="id" value={c.id} />

          <SectionTitle>التعريف</SectionTitle>
          <Field label="الاسم (إنجليزي)"><Input name="nameEn" defaultValue={c.nameEn ?? ""} required /></Field>
          <Field label="الاسم (عربي)"><Input name="nameAr" defaultValue={c.nameAr ?? ""} /></Field>
          <Field label="القطاع"><Input name="sector" defaultValue={c.sector ?? ""} /></Field>
          <Field label="النشاط التجاري"><Input name="activity" defaultValue={c.activity ?? ""} /></Field>
          <div className="col-span-2">
            <Field label="وصف النشاط"><Textarea name="description" defaultValue={c.description ?? ""} rows={2} /></Field>
          </div>
          <Field label="حجم الشركة"><Input name="companySize" defaultValue={c.companySize ?? ""} placeholder="مثال: 20-200" /></Field>
          <Field label="السجل التجاري"><Input name="commercialReg" defaultValue={c.commercialReg ?? ""} dir="ltr" /></Field>

          <SectionTitle>الموقع</SectionTitle>
          <Field label="الدولة"><Input name="country" defaultValue={c.country ?? ""} /></Field>
          <Field label="المنطقة"><Input name="region" defaultValue={c.region ?? ""} /></Field>
          <Field label="المدينة"><Input name="city" defaultValue={c.city ?? ""} /></Field>
          <Field label="العنوان"><Input name="address" defaultValue={c.address ?? ""} /></Field>

          <SectionTitle>التواصل</SectionTitle>
          <Field label="الموقع الإلكتروني"><Input name="website" defaultValue={c.website ?? ""} dir="ltr" placeholder="example.com" /></Field>
          <Field label="البريد الأساسي"><Input name="email" defaultValue={c.email ?? ""} dir="ltr" type="email" /></Field>
          <Field label="بريد المبيعات"><Input name="salesEmail" defaultValue={c.salesEmail ?? ""} dir="ltr" type="email" /></Field>
          <Field label="بريد المشتريات"><Input name="procurementEmail" defaultValue={c.procurementEmail ?? ""} dir="ltr" type="email" /></Field>
          <Field label="بريد الإدارة"><Input name="adminEmail" defaultValue={c.adminEmail ?? ""} dir="ltr" type="email" /></Field>
          <Field label="الهاتف الثابت"><Input name="phone" defaultValue={c.phone ?? ""} dir="ltr" /></Field>
          <Field label="الجوال"><Input name="mobile" defaultValue={c.mobile ?? ""} dir="ltr" /></Field>
          <Field label="واتساب (رقم)"><Input name="whatsapp" defaultValue={c.whatsapp ?? ""} dir="ltr" /></Field>
          <Field label="رابط واتساب"><Input name="whatsappLink" defaultValue={c.whatsappLink ?? ""} dir="ltr" placeholder="https://wa.me/..." /></Field>

          <SectionTitle>الموقع والروابط</SectionTitle>
          <div className="col-span-2">
            <Field label="رابط خرائط قوقل" hint="رابط موقعهم بالضبط إذا عندك، وإذا ما عندك نسوي رابط بحث من الاسم والمدينة.">
              <Input name="mapsUrl" defaultValue={c.mapsUrl ?? ""} dir="ltr" placeholder="https://maps.google.com/..." />
            </Field>
          </div>
          <Field label="رابط نموذج التواصل"><Input name="contactFormUrl" defaultValue={c.contactFormUrl ?? ""} dir="ltr" /></Field>
          <Field label="رابط تسجيل الموردين"><Input name="supplierRegUrl" defaultValue={c.supplierRegUrl ?? ""} dir="ltr" /></Field>

          <SectionTitle>حسابات حساباتهم</SectionTitle>
          <Field label="لينكدإن"><Input name="social_linkedin" defaultValue={social.linkedin ?? ""} dir="ltr" /></Field>
          <Field label="X (تويتر)"><Input name="social_x" defaultValue={social.x ?? ""} dir="ltr" /></Field>
          <Field label="إنستغرام"><Input name="social_instagram" defaultValue={social.instagram ?? ""} dir="ltr" /></Field>
          <Field label="فيسبوك"><Input name="social_facebook" defaultValue={social.facebook ?? ""} dir="ltr" /></Field>
          <Field label="سناب شات"><Input name="social_snapchat" defaultValue={social.snapchat ?? ""} dir="ltr" /></Field>
          <Field label="تيك توك"><Input name="social_tiktok" defaultValue={social.tiktok ?? ""} dir="ltr" /></Field>
          <Field label="يوتيوب"><Input name="social_youtube" defaultValue={social.youtube ?? ""} dir="ltr" /></Field>

          <SectionTitle>أخرى</SectionTitle>
          <div className="col-span-2">
            <Field label="ملاحظات"><Textarea name="notes" defaultValue={c.notes ?? ""} rows={2} /></Field>
          </div>

          <div className="col-span-2 flex justify-start gap-2 pt-2">
            <Button type="submit">حفظ التعديلات</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
