"use client";

import { useState } from "react";
import { Zap, Plus, Play, Pencil, Trash2, X, Database, PenLine, Webhook, ListChecks, Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import {
  createTriggerRuleAction, updateTriggerRuleAction, deleteTriggerRuleAction,
  evaluateTriggerRuleAction, recordManualTriggerFactAction, dismissTriggerEventAction,
} from "@/lib/actions/growth-complete";
import { Notice, Empty, SwitchRow, fmtDateTime, usePanelAction } from "./shared";

export type TriggerRule = {
  id: string; name: string; kind: string; source: string; sourceLabel: string;
  withinDays: number; action: string; intervalHours: number; enabled: boolean;
  lastEvaluatedAt: string | null; nextEvaluateAt: string | null; _count?: { events: number };
};
export type TriggerEvent = {
  id: string; companyId: string; companyName: string; kind: string; label: string;
  source: string; sourceLabel: string; status: string; taskId: string | null;
  opportunityId: string | null; createdAt: string;
};
export type CompanyOption = { id: string; name: string };

const KIND_LABEL: Record<string, string> = {
  cr_expiry: "قرب انتهاء السجل التجاري",
  license_expiry: "قرب انتهاء ترخيص",
  tender_match: "مطابقة مناقصة مسجلة عندنا",
  new_branch: "فرع جديد",
};
const SOURCE_META: Record<string, { label: string; desc: string; Icon: typeof Database }> = {
  existing: { label: "بيانات موجودة في المنصة", desc: "حقائق محفوظة أصلاً على ملف العميل المحتمل في iSales.", Icon: Database },
  manual: { label: "إدخال يدوي", desc: "أنت تدخل الحقيقة بنفسك من نموذج «إدخال حقيقة يدوياً» تحت.", Icon: PenLine },
  webhook: { label: "Webhook وارد", desc: "نظام خارجي يرسل الحقيقة موقّعة إلى Webhook الوارد (تفاصيله في قسم Webhooks).", Icon: Webhook },
};

function SourceBadge({ source, sourceLabel }: { source: string; sourceLabel: string }) {
  const meta = SOURCE_META[source];
  const Icon = meta?.Icon ?? Database;
  return (
    <Badge variant={source === "manual" ? "info" : source === "webhook" ? "warning" : "secondary"}>
      <Icon className="size-3.5" aria-hidden />المصدر: {sourceLabel || meta?.label || source}
    </Badge>
  );
}

const fd = (obj: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.set(k, v);
  return f;
};

function RuleForm({ initial, onDone, pending, run }: {
  initial?: TriggerRule; onDone: () => void; pending: boolean;
  run: (fn: () => Promise<any>, ok?: string | ((r: any) => string)) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState(initial?.kind ?? "cr_expiry");
  const [source, setSource] = useState(initial?.source ?? "existing");
  const [withinDays, setWithinDays] = useState(String(initial?.withinDays ?? 60));
  const [action, setAction] = useState(initial?.action ?? "task");
  const [intervalHours, setIntervalHours] = useState(String(initial?.intervalHours ?? 24));
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name, kind, source, withinDays, action, intervalHours, enabled: enabled ? "1" : "0" };
    run(
      () => (initial ? updateTriggerRuleAction(fd({ id: initial.id, ...payload })) : createTriggerRuleAction(fd(payload))),
      initial ? "انحفظت القاعدة." : "انشئت القاعدة — قيّمها الآن أو انتظر موعدها المجدول.",
    );
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-primary/25 bg-primary/[0.02] p-4">
      <p className="font-extrabold">{initial ? `تعديل «${initial.name}»` : "قاعدة محفز جديدة"}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="اسم القاعدة">
          <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="مثال: سجلات تنتهي خلال شهرين" />
        </Field>
        <Field label="وش نراقب؟">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(KIND_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        <Field label="مصدر الحقيقة" hint={SOURCE_META[source]?.desc}>
          <Select value={source} onChange={(e) => setSource(e.target.value)}>
            {Object.entries(SOURCE_META).map(([v, m]) => <option key={v} value={v}>{m.label}</option>)}
          </Select>
        </Field>
        <Field label="وش يصير عند المطابقة؟" hint="مهمة متابعة لك، أو فرصة بيع جديدة على العميل المحتمل.">
          <Select value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="task">إنشاء مهمة متابعة</option>
            <option value="opportunity">إنشاء فرصة بيع</option>
          </Select>
        </Field>
        <Field label="نافذة القرب (يوم)" hint="للانتهاءات: نلتقط من ينتهي خلال هذي الأيام.">
          <Input type="number" min={1} max={365} value={withinDays} onChange={(e) => setWithinDays(e.target.value)} required />
        </Field>
        <Field label="كل كم ساعة تُقيّم تلقائياً؟">
          <Input type="number" min={1} max={720} value={intervalHours} onChange={(e) => setIntervalHours(e.target.value)} required />
        </Field>
      </div>
      <SwitchRow label="القاعدة شغالة" desc="الموقوفة ما تُقيّم ولا تنشئ مهام أو فرص." checked={enabled} onChange={setEnabled} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>{initial ? "حفظ التعديل" : "إنشاء القاعدة"}</Button>
        <Button type="button" variant="ghost" onClick={onDone}><X className="size-4" />إلغاء</Button>
      </div>
    </form>
  );
}

export function TriggersPanel({ rules, events, companies }: {
  rules: TriggerRule[]; events: TriggerEvent[]; companies: CompanyOption[];
}) {
  const { msg, pending, run } = usePanelAction();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [companyQuery, setCompanyQuery] = useState("");
  const [factCompany, setFactCompany] = useState("");
  const [crDate, setCrDate] = useState("");
  const [licenseDate, setLicenseDate] = useState("");
  const [tenderMatches, setTenderMatches] = useState("");
  const [branchDate, setBranchDate] = useState("");

  const filteredCompanies = companies
    .filter((c) => !companyQuery || c.name.includes(companyQuery))
    .slice(0, 60);

  const submitFact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!factCompany) return;
    const payload: Record<string, string> = { companyId: factCompany };
    if (crDate) payload.commercialRegExpiresAt = crDate;
    if (licenseDate) payload.licenseExpiresAt = licenseDate;
    if (tenderMatches) payload.tenderMatches = tenderMatches;
    if (branchDate) payload.newBranchAt = branchDate;
    run(() => recordManualTriggerFactAction(fd(payload)),
      "انحفظت الحقيقة على ملف العميل المحتمل بمصدر «إدخال يدوي» — قيّم القاعدة لتلتقطها.");
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-sky-500/30 bg-sky-500/[0.05] p-4 text-[13px] leading-relaxed">
        <p className="font-extrabold">من وين تجي الحقائق؟ ثلاث مصادر بس، ومكتوبة صراحة على كل قاعدة وحدث:</p>
        <ul className="mt-2 grid gap-2 sm:grid-cols-3">
          {Object.entries(SOURCE_META).map(([k, m]) => (
            <li key={k} className="rounded-xl bg-background/70 p-3">
              <span className="flex items-center gap-1.5 font-bold"><m.Icon className="size-4 text-primary" aria-hidden />{m.label}</span>
              <span className="mt-0.5 block text-muted-foreground">{m.desc}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-muted-foreground">ما فيه أي مصدر بيانات خارجي حي مربوط — القواعد تشتغل على الحقائق المحفوظة عندنا فقط، مهما كان مصدرها.</p>
      </div>

      <Notice msg={msg} />

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <Zap className="size-5 text-primary" aria-hidden />قواعد المحفزات ({rules.length})
            {!creating ? (
              <Button size="sm" className="ms-auto" onClick={() => { setCreating(true); setEditingId(null); }}>
                <Plus className="size-4" />قاعدة جديدة
              </Button>
            ) : null}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {creating ? <RuleForm onDone={() => setCreating(false)} pending={pending} run={run} /> : null}
          {rules.length === 0 && !creating ? (
            <Empty title="لا قواعد محفزات بعد"
              desc="أنشئ قاعدة مثل «سجل تجاري ينتهي خلال 60 يوم» واختر مصدرها، وكل مطابقة تتحول لمهمة أو فرصة من نفسها." />
          ) : rules.map((r) => (
            <article key={r.id} className="rounded-2xl border border-border/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-extrabold">{r.name}</h4>
                <Badge variant={r.enabled ? "success" : "muted"}>{r.enabled ? "شغالة" : "موقوفة"}</Badge>
                <SourceBadge source={r.source} sourceLabel={r.sourceLabel} />
                <span className="ms-auto text-[13px] text-muted-foreground tabular-nums">{r._count?.events ?? 0} حدث</span>
              </div>
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-[13px] text-muted-foreground sm:grid-cols-2 lg:grid-cols-3">
                <div>نراقب: <b className="text-foreground">{KIND_LABEL[r.kind] ?? r.kind}</b></div>
                <div>النافذة: <b className="text-foreground tabular-nums">{r.withinDays} يوم</b></div>
                <div>عند المطابقة: <b className="text-foreground">{r.action === "opportunity" ? "فرصة بيع" : "مهمة متابعة"}</b></div>
                <div>التقييم التلقائي: <b className="text-foreground tabular-nums">كل {r.intervalHours} ساعة</b></div>
                <div>آخر تقييم: <b className="text-foreground">{fmtDateTime(r.lastEvaluatedAt)}</b></div>
                <div>التقييم الجاي: <b className="text-foreground">{r.enabled ? fmtDateTime(r.nextEvaluateAt) : "— (موقوفة)"}</b></div>
              </dl>
              {editingId === r.id ? (
                <div className="mt-3"><RuleForm initial={r} onDone={() => setEditingId(null)} pending={pending} run={run} /></div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" disabled={pending || !r.enabled}
                    onClick={() => run(() => evaluateTriggerRuleAction(fd({ id: r.id })),
                      (res) => res.created ? `التقييم خلص: ${res.created} محفز جديد تحوّل حسب القاعدة.` : "التقييم خلص: ما فيه مطابقات جديدة.")}>
                    <Play className="size-4" />قيّم الآن
                  </Button>
                  <Button size="sm" variant="outline" disabled={pending}
                    onClick={() => run(() => updateTriggerRuleAction(fd({ id: r.id, enabled: r.enabled ? "0" : "1" })),
                      r.enabled ? "أُوقفت القاعدة." : "اشتغلت القاعدة.")}>
                    {r.enabled ? "إيقاف" : "تشغيل"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditingId(r.id); setCreating(false); }}>
                    <Pencil className="size-4" />تعديل
                  </Button>
                  {confirmDelete === r.id ? (
                    <>
                      <Button size="sm" variant="destructive" disabled={pending}
                        onClick={() => { run(() => deleteTriggerRuleAction(fd({ id: r.id })), "انحذفت القاعدة وأحداثها."); setConfirmDelete(null); }}>
                        أكّد الحذف
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>تراجع</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(r.id)}>
                      <Trash2 className="size-4" />حذف
                    </Button>
                  )}
                </div>
              )}
            </article>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><PenLine className="size-5 text-primary" aria-hidden />إدخال حقيقة يدوياً</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
            عرفت إن سجل شركة بينتهي أو فتحت فرع؟ سجّل الحقيقة هنا على ملف العميل المحتمل بمصدر «إدخال يدوي» صراحة، والقواعد تلتقطها عند تقييمه.
          </p>
          <form onSubmit={submitFact} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ابحث عن العميل المحتمل">
                <Input value={companyQuery} onChange={(e) => setCompanyQuery(e.target.value)} placeholder="اكتب جزءاً من الاسم…" />
              </Field>
              <Field label="العميل المحتمل">
                <Select value={factCompany} onChange={(e) => setFactCompany(e.target.value)} required>
                  <option value="">— اختر العميل المحتمل —</option>
                  {filteredCompanies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="انتهاء السجل التجاري (اختياري)"><Input type="date" value={crDate} onChange={(e) => setCrDate(e.target.value)} /></Field>
              <Field label="انتهاء ترخيص (اختياري)"><Input type="date" value={licenseDate} onChange={(e) => setLicenseDate(e.target.value)} /></Field>
              <Field label="عدد مطابقات مناقصات مسجلة (اختياري)"><Input type="number" min={0} value={tenderMatches} onChange={(e) => setTenderMatches(e.target.value)} /></Field>
              <Field label="تاريخ افتتاح فرع جديد (اختياري)"><Input type="date" value={branchDate} onChange={(e) => setBranchDate(e.target.value)} /></Field>
            </div>
            <Button type="submit" disabled={pending || !factCompany}>حفظ الحقيقة على ملف العميل المحتمل</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ListChecks className="size-5 text-primary" aria-hidden />أحداث المحفزات الأخيرة ({events.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <Empty title="لا أحداث بعد" desc="عند تقييم قاعدة ولقيت مطابقة، يظهر الحدث هنا بمصدره وتحويله لمهمة أو فرصة." />
          ) : (
            <ul className="divide-y divide-border/60">
              {events.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 py-3">
                  <Building2 className="size-4 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-snug">{e.companyName} — {e.label}</p>
                    <p className="text-[13px] text-muted-foreground">{fmtDateTime(e.createdAt)} · {KIND_LABEL[e.kind] ?? e.kind}</p>
                  </div>
                  <SourceBadge source={e.source} sourceLabel={e.sourceLabel} />
                  <Badge variant={e.status === "converted" ? "success" : e.status === "dismissed" ? "muted" : "warning"}>
                    {e.status === "converted" ? (e.opportunityId ? "تحوّل لفرصة" : "تحوّل لمهمة") : e.status === "dismissed" ? "مُهمل" : "جديد"}
                  </Badge>
                  {e.status !== "dismissed" ? (
                    <Button size="sm" variant="ghost" disabled={pending}
                      onClick={() => run(() => dismissTriggerEventAction(fd({ id: e.id })), "أُهمل الحدث.")}>
                      إهمال
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
