"use client";

import { useState } from "react";
import { CalendarClock, Copy, Check, ExternalLink, XCircle, ListChecks } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field, Select, Textarea } from "@/components/ui/input";
import { updateBookingSettingsAction, cancelBookingAction } from "@/lib/actions/growth-complete";
import { Notice, Empty, SwitchRow, fmtDateTime, usePanelAction } from "./shared";

export type BookingSettings = {
  slug: string; enabled: boolean; title: string; description: string;
  durationMinutes: number; bufferMinutes: number; minNoticeHours: number;
  maxDaysAhead: number; timezone: string;
  weeklyHours: Record<string, [string, string][]>;
};
export type BookingRow = {
  id: string; name: string; email: string; phone: string | null;
  companyName: string | null; startsAt: string; endsAt: string;
  timezone: string; status: string; notes: string | null;
};

const fd = (obj: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.set(k, v);
  return f;
};

const DAYS: [string, string][] = [
  ["0", "الأحد"], ["1", "الاثنين"], ["2", "الثلاثاء"], ["3", "الأربعاء"],
  ["4", "الخميس"], ["5", "الجمعة"], ["6", "السبت"],
];

export function BookingSettingsPanel({ settings, bookings, appUrl }: {
  settings: BookingSettings; bookings: BookingRow[]; appUrl: string;
}) {
  const { msg, pending, run } = usePanelAction();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [title, setTitle] = useState(settings.title);
  const [description, setDescription] = useState(settings.description);
  const [duration, setDuration] = useState(String(settings.durationMinutes));
  const [buffer, setBuffer] = useState(String(settings.bufferMinutes));
  const [minNotice, setMinNotice] = useState(String(settings.minNoticeHours));
  const [maxDays, setMaxDays] = useState(String(settings.maxDaysAhead));
  const [timezone, setTimezone] = useState(settings.timezone);
  const [hours, setHours] = useState<Record<string, { on: boolean; from: string; to: string }>>(() => {
    const out: Record<string, { on: boolean; from: string; to: string }> = {};
    for (const [k] of DAYS) {
      const range = settings.weeklyHours?.[k]?.[0];
      out[k] = { on: !!range, from: range?.[0] ?? "09:00", to: range?.[1] ?? "17:00" };
    }
    return out;
  });
  const [copied, setCopied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const publicUrl = `${appUrl}/booking/${settings.slug}`;
  const upcoming = bookings.filter((b) => b.status === "confirmed");

  const save = () => {
    const weeklyHours: Record<string, [string, string][]> = {};
    for (const [k] of DAYS) if (hours[k].on) weeklyHours[k] = [[hours[k].from, hours[k].to]];
    run(() => updateBookingSettingsAction(fd({
      slug: settings.slug, enabled: enabled ? "1" : "0", title, description,
      durationMinutes: duration, bufferMinutes: buffer, minNoticeHours: minNotice,
      maxDaysAhead: maxDays, timezone, weeklyHours: JSON.stringify(weeklyHours),
    })), enabled
      ? "انحفظت إعدادات الحجز وصفحة الحجز العامة شغالة بالمواعيد هذي."
      : "انحفظت الإعدادات والحجز العام موقوف — الصفحة تعرض «الحجز غير مفعّل حالياً».");
  };

  return (
    <div className="space-y-5">
      <Notice msg={msg} />
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <CalendarClock className="size-5 text-primary" aria-hidden />صفحة حجز الاجتماعات العامة
            <Badge variant={settings.enabled ? "success" : "muted"}>{settings.enabled ? "الحجز مفعّل" : "الحجز موقوف"}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-muted/30 p-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-muted-foreground">رابط الحجز العام — شاركه مع المهتمين</p>
              <p className="break-all font-mono text-[13px] font-bold" dir="ltr">{publicUrl}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(publicUrl); setCopied(true); setTimeout(() => setCopied(false), 1600); }}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "اننسخ" : "نسخ الرابط"}
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <a href={`/booking/${settings.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" />معاينة الصفحة
              </a>
            </Button>
          </div>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            المواعيد المعروضة حقيقية من إعداداتك تحت، والمحجوز يختفي من نفسه وما يقدر اثنان يحجزون نفس الموعد.
            الحجز ينشئ لك مهمة تذكير وإشعاراً، ويخرج الحاجز من التغذية ويوقف مهام مطاردته — وبدون أي بريد تأكيد تلقائي، التأكيد منك عبر قناة معتمدة.
          </p>

          <SwitchRow label="تفعيل الحجز العام" desc="موقوف = الصفحة تعرض إن الحجز غير مفعّل حالياً، بدون مواعيد." checked={enabled} onChange={setEnabled} />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="عنوان الصفحة"><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
            <Field label="المنطقة الزمنية" hint="المواعيد تنعرض وتُحسب بهذي المنطقة.">
              <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                <option value="Asia/Riyadh">الرياض (Asia/Riyadh)</option>
                <option value="Asia/Dubai">دبي (Asia/Dubai)</option>
                <option value="Asia/Kuwait">الكويت (Asia/Kuwait)</option>
                <option value="Asia/Qatar">الدوحة (Asia/Qatar)</option>
                <option value="Africa/Cairo">القاهرة (Africa/Cairo)</option>
                <option value="UTC">UTC</option>
              </Select>
            </Field>
          </div>
          <Field label="وصف قصير يظهر للحاجز">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2}
              placeholder="مثال: مكالمة قصيرة نعرض فيها النظام على نشاطكم ونجاوب على أسئلتكم." />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="مدة الاجتماع (دقيقة)"><Input type="number" min={5} max={240} value={duration} onChange={(e) => setDuration(e.target.value)} required /></Field>
            <Field label="فاصل بين الاجتماعات (دقيقة)"><Input type="number" min={0} max={240} value={buffer} onChange={(e) => setBuffer(e.target.value)} required /></Field>
            <Field label="أقل مهلة قبل الموعد (ساعة)" hint="ما ينحجز موعد أقرب من كذا."><Input type="number" min={0} max={336} value={minNotice} onChange={(e) => setMinNotice(e.target.value)} required /></Field>
            <Field label="الحجز لحد كم يوم قدام؟"><Input type="number" min={1} max={60} value={maxDays} onChange={(e) => setMaxDays(e.target.value)} required /></Field>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-extrabold">أوقات الدوام الأسبوعية</legend>
            {DAYS.map(([k, label]) => (
              <div key={k} className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 px-3 py-2">
                <label className="flex min-h-11 min-w-28 cursor-pointer items-center gap-2 text-sm font-bold">
                  <input type="checkbox" checked={hours[k].on} className="size-5 accent-[hsl(var(--primary))]"
                    onChange={(e) => setHours((h) => ({ ...h, [k]: { ...h[k], on: e.target.checked } }))} />
                  {label}
                </label>
                {hours[k].on ? (
                  <span className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
                    من
                    <Input type="time" aria-label={`بداية دوام ${label}`} value={hours[k].from} className="w-36"
                      onChange={(e) => setHours((h) => ({ ...h, [k]: { ...h[k], from: e.target.value } }))} />
                    إلى
                    <Input type="time" aria-label={`نهاية دوام ${label}`} value={hours[k].to} className="w-36"
                      onChange={(e) => setHours((h) => ({ ...h, [k]: { ...h[k], to: e.target.value } }))} />
                  </span>
                ) : <span className="text-[13px] text-muted-foreground">إجازة — ما فيه مواعيد</span>}
              </div>
            ))}
          </fieldset>

          <Button disabled={pending} onClick={save}>حفظ إعدادات الحجز</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ListChecks className="size-5 text-primary" aria-hidden />الحجوزات الجاية ({upcoming.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <Empty title="لا حجوزات جاية" desc="شارك رابط الحجز مع المهتمين، وكل حجز يظهر هنا وينشئ لك مهمة تذكير قبل الاجتماع بساعة." />
          ) : (
            <ul className="divide-y divide-border/60">
              {upcoming.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">
                      {b.name}{b.companyName ? <span className="font-normal text-muted-foreground"> — {b.companyName}</span> : null}
                    </p>
                    <p className="text-[13px] leading-relaxed text-muted-foreground">
                      {fmtDateTime(b.startsAt)} إلى {fmtDateTime(b.endsAt)} ({b.timezone}) · <span dir="ltr">{b.email}</span>
                      {b.phone ? <> · <span dir="ltr">{b.phone}</span></> : null}
                    </p>
                    {b.notes ? <p className="mt-0.5 text-[13px] text-muted-foreground">ملاحظته: {b.notes}</p> : null}
                  </div>
                  <Badge variant="success">مؤكد</Badge>
                  {confirmCancel === b.id ? (
                    <>
                      <Button size="sm" variant="destructive" disabled={pending}
                        onClick={() => { run(() => cancelBookingAction(fd({ id: b.id })), "أُلغي الحجز وتحرر الموعد، وأُلغيت مهمة التذكير."); setConfirmCancel(null); }}>
                        أكّد الإلغاء
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmCancel(null)}>تراجع</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirmCancel(b.id)}>
                      <XCircle className="size-4" />إلغاء الحجز
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
