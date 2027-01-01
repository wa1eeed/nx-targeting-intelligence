"use client";

import { useMemo, useState, useTransition } from "react";
import { Plus, Trash2, ChevronUp, ChevronDown, Check, Eye, History, Save, ShieldCheck, Sparkles, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { TabsLite } from "@/components/ui/tabs-lite";
import { cn, formatDateTime } from "@/lib/utils";

// Generic rules-guide editor — shared by the Message Writing Guide and the Landing
// Design Guide (same function & design). Channels are optional: when `channels` is
// omitted the editor is single-scope (no per-section channel, one preview).

type RType = "mandatory" | "recommended" | "forbidden";
type Rule = { id: string; text: string; type: RType; enabled: boolean };
type Sec = { id: string; title: string; intro?: string; channel?: string; rules: Rule[] };
export type EditableGuide = {
  version: number;
  intro: string;
  sections: Sec[];
  enforceRead: boolean;
  readValidityHours: number;
  history: { version: number; savedAt: string; savedBy?: string; snapshot: { intro: string; sections: Sec[] } }[];
  updatedBy?: string;
};

const rid = () => Math.random().toString(36).slice(2, 9);

const TYPE_META: Record<RType, { label: string; accent: string; tile: string; pill: string }> = {
  mandatory: { label: "إلزامي", accent: "border-r-primary", tile: "bg-primary/10 text-primary ring-primary/15", pill: "bg-primary text-primary-foreground" },
  forbidden: { label: "ممنوع", accent: "border-r-red-500", tile: "bg-red-50 text-red-600 ring-red-200 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-900", pill: "bg-red-500 text-white" },
  recommended: { label: "موصى به", accent: "border-r-sky-500", tile: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:ring-sky-900", pill: "bg-sky-500 text-white" },
};

function compile(guide: EditableGuide, noun: string, channel?: string): string {
  const applies = (s: Sec) => !channel || !s.channel || s.channel === "all" || s.channel === channel;
  const byType: Record<RType, string[]> = { mandatory: [], recommended: [], forbidden: [] };
  for (const sec of guide.sections) {
    if (!applies(sec)) continue;
    for (const r of sec.rules) if (r.enabled && r.text.trim()) byType[r.type].push(`- ${r.text.trim()}  (${sec.title})`);
  }
  const parts = [`# قواعد ${noun} — الإصدار ${guide.version}`];
  if (guide.intro.trim()) parts.push(guide.intro.trim());
  if (byType.mandatory.length) parts.push(`## إلزامي\n${byType.mandatory.join("\n")}`);
  if (byType.recommended.length) parts.push(`## موصى به\n${byType.recommended.join("\n")}`);
  if (byType.forbidden.length) parts.push(`## ممنوع\n${byType.forbidden.join("\n")}`);
  return parts.join("\n\n");
}

export function GuideEditor({
  initial,
  save,
  restore,
  channels,
  previewTabs,
  noun,
  toolName,
}: {
  initial: EditableGuide;
  save: (payload: string) => Promise<void>;
  restore: (version: number) => Promise<void>;
  channels?: { value: string; label: string }[];
  previewTabs?: { key: string; label: string; channel: string }[];
  noun: string;
  toolName: string;
}) {
  const [intro, setIntro] = useState(initial.intro);
  const [sections, setSections] = useState<Sec[]>(initial.sections);
  const [enforceRead, setEnforceRead] = useState(initial.enforceRead);
  const [readHours, setReadHours] = useState(initial.readValidityHours);
  const [pending, start] = useTransition();
  const [dirty, setDirty] = useState(false);
  const [confirm, setConfirm] = useState<{ title: string; consequence: string; run: () => void } | null>(null);
  const touch = () => setDirty(true);

  const counts = useMemo(() => {
    const c: Record<RType, number> = { mandatory: 0, recommended: 0, forbidden: 0 };
    for (const s of sections) for (const r of s.rules) if (r.enabled) c[r.type]++;
    return c;
  }, [sections]);

  const previewGuide: EditableGuide = { ...initial, intro, sections, enforceRead, readValidityHours: readHours };

  const setSection = (i: number, patch: Partial<Sec>) => { setSections((p) => p.map((s, idx) => (idx === i ? { ...s, ...patch } : s))); touch(); };
  const moveSection = (i: number, dir: -1 | 1) => { setSections((p) => { const j = i + dir; if (j < 0 || j >= p.length) return p; const n = [...p]; [n[i], n[j]] = [n[j], n[i]]; return n; }); touch(); };
  const removeSection = (i: number) => { setSections((p) => p.filter((_, idx) => idx !== i)); touch(); };
  const addSection = () => { setSections((p) => [...p, { id: rid(), title: "قسم جديد", intro: "", channel: channels ? "all" : undefined, rules: [] }]); touch(); };
  const setRule = (si: number, ri: number, patch: Partial<Rule>) => { setSections((p) => p.map((s, idx) => (idx === si ? { ...s, rules: s.rules.map((r, j) => (j === ri ? { ...r, ...patch } : r)) } : s))); touch(); };
  const moveRule = (si: number, ri: number, dir: -1 | 1) => { setSections((p) => p.map((s, idx) => { if (idx !== si) return s; const j = ri + dir; if (j < 0 || j >= s.rules.length) return s; const r = [...s.rules]; [r[ri], r[j]] = [r[j], r[ri]]; return { ...s, rules: r }; })); touch(); };
  const removeRule = (si: number, ri: number) => { setSections((p) => p.map((s, idx) => (idx === si ? { ...s, rules: s.rules.filter((_, j) => j !== ri) } : s))); touch(); };
  const addRule = (si: number) => { setSections((p) => p.map((s, idx) => (idx === si ? { ...s, rules: [...s.rules, { id: rid(), text: "", type: "mandatory", enabled: true }] } : s))); touch(); };

  const doSave = () => start(async () => { await save(JSON.stringify({ intro, sections, enforceRead, readValidityHours: readHours })); setDirty(false); });

  return (
    <div className="space-y-4">
      <Dialog open={!!confirm} onOpenChange={(o) => { if (!o) setConfirm(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{confirm?.title}</DialogTitle>
            <DialogDescription>ما سيحدث: {confirm?.consequence}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-start gap-2 pt-1">
            <Button type="button" variant="destructive" className="min-h-11" onClick={() => { confirm?.run(); setConfirm(null); }}>نعم، تأكيد</Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirm(null)}>إلغاء</Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Version / counts card */}
      <div className="rounded-[22px] border bg-card p-5 sheen">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[13px] text-muted-foreground">النسخة اللي نمشي عليها الحين</div>
            <div className="text-3xl font-extrabold tracking-tight tabular-nums">الإصدار {initial.version}</div>
            <div className="text-[13px] text-muted-foreground mt-0.5">{initial.updatedBy ? <>آخر حفظ: <span dir="ltr">{initial.updatedBy}</span></> : "النسخة الأصلية"}</div>
          </div>
          <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5">
            {(["mandatory", "forbidden", "recommended"] as RType[]).map((t) => (
              <div key={t} className={cn("rounded-[18px] px-4 py-3 text-center ring-1", TYPE_META[t].tile)}>
                <div className="text-2xl font-extrabold tabular-nums leading-none">{counts[t]}</div>
                <div className="mt-1 text-[13px] font-semibold">{TYPE_META[t].label}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          هذي القواعد هي المرجع الوحيد. أي محادثة ذكاء اصطناعي متصلة بالمنصة تقرؤها قبل العمل؛ والإنشاء/التعديل مرفوض قبل قراءته. أي تعديل تحفظه يصل للذكاء الاصطناعي فوراً مع رقم إصدار جديد.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary"><span className="size-2 rounded-full bg-primary" />إلزامي: يمشي دايم</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 font-semibold text-sky-600 dark:text-sky-300"><span className="size-2 rounded-full bg-sky-500" />يفضل: إلا إذا فيه سبب</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 font-semibold text-red-600 dark:text-red-300"><span className="size-2 rounded-full bg-red-500" />ممنوع: ما يصير أبد</span>
        </div>
      </div>

      {/* Intro */}
      <div className="rounded-[22px] border bg-card p-4">
        <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-primary" />المقدمة — أول شي يقراه</div>
        <Textarea value={intro} onChange={(e) => { setIntro(e.target.value); touch(); }} rows={3} dir="auto" className="text-[13px]" placeholder="تنكتب فوق، قبل القواعد." />
      </div>

      {/* Sections */}
      {sections.map((sec, si) => (
        <div key={sec.id} className="rounded-[22px] border bg-card p-4">
          <div className="flex items-start gap-2">
            <span className="mt-1 inline-flex size-7 shrink-0 items-center justify-center rounded-[14px] bg-primary/10 text-sm font-bold text-primary tabular-nums">{si + 1}</span>
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Input value={sec.title} onChange={(e) => setSection(si, { title: e.target.value })} className="flex-1 min-w-0 sm:min-w-[12rem] font-semibold" placeholder="عنوان القسم" />
                {channels ? (
                  <Select value={sec.channel ?? "all"} onChange={(e) => setSection(si, { channel: e.target.value })} className="w-32 text-[13px]">
                    {channels.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </Select>
                ) : null}
                <div className="flex items-center gap-1">
                  <IconBtn title="أعلى" onClick={() => moveSection(si, -1)} disabled={si === 0}><ChevronUp className="size-4" /></IconBtn>
                  <IconBtn title="أسفل" onClick={() => moveSection(si, 1)} disabled={si === sections.length - 1}><ChevronDown className="size-4" /></IconBtn>
                  <IconBtn title="حذف القسم" danger onClick={() => setConfirm({ title: `حذف قسم «${sec.title}»`, consequence: `يُحذف القسم وقواعده (${sec.rules.length}) من المسودة. لا يصل الحذف إلى الذكاء الاصطناعي حتى تحفظ إصداراً جديداً، ويمكنك التراجع قبل الحفظ بإعادة تحميل الصفحة.`, run: () => removeSection(si) })}><Trash2 className="size-4" /></IconBtn>
                </div>
              </div>
              <Input value={sec.intro ?? ""} onChange={(e) => setSection(si, { intro: e.target.value })} className="text-[13px] text-muted-foreground" placeholder="وصف قصير للقسم (اختياري)" />
            </div>
          </div>

          <div className="mt-3 space-y-2 pr-9">
            {sec.rules.map((rule, ri) => (
              <div key={rule.id} className={cn("rounded-[18px] border border-r-4 bg-background/60 p-3", TYPE_META[rule.type].accent)}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(["mandatory", "recommended", "forbidden"] as RType[]).map((t) => (
                      <button key={t} type="button" onClick={() => setRule(si, ri, { type: t })}
                        className={cn("rounded-[14px] px-2.5 py-1 text-[13px] font-semibold transition-all", rule.type === t ? TYPE_META[t].pill : "bg-muted text-muted-foreground hover:bg-muted/70")}>
                        {TYPE_META[t].label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setRule(si, ri, { enabled: !rule.enabled })}
                      className={cn("inline-flex items-center gap-1.5 rounded-[14px] px-2 py-1 text-[13px] font-semibold transition-all", rule.enabled ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-muted text-muted-foreground")}>
                      <span className={cn("inline-flex size-4 items-center justify-center rounded-full", rule.enabled ? "bg-emerald-500 text-white" : "border border-muted-foreground/40")}>{rule.enabled ? <Check className="size-3" /> : null}</span>
                      {rule.enabled ? "مفعّلة" : "متوقّفة"}
                    </button>
                    <IconBtn title="أعلى" onClick={() => moveRule(si, ri, -1)} disabled={ri === 0}><ChevronUp className="size-4" /></IconBtn>
                    <IconBtn title="أسفل" onClick={() => moveRule(si, ri, 1)} disabled={ri === sec.rules.length - 1}><ChevronDown className="size-4" /></IconBtn>
                    <IconBtn title="حذف القاعدة" danger onClick={() => setConfirm({ title: "حذف القاعدة", consequence: "تُحذف القاعدة من المسودة. لا يصل الحذف إلى الذكاء الاصطناعي حتى تحفظ إصداراً جديداً.", run: () => removeRule(si, ri) })}><Trash2 className="size-4" /></IconBtn>
                  </div>
                </div>
                <Textarea value={rule.text} onChange={(e) => setRule(si, ri, { text: e.target.value })} rows={2} dir="auto" className={cn("text-[13px]", !rule.enabled && "opacity-60")} placeholder="نصّ القاعدة…" />
              </div>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => addRule(si)} className="text-primary"><Plus className="size-4" />إضافة قاعدة</Button>
          </div>
        </div>
      ))}

      <Button type="button" variant="secondary" onClick={addSection} className="w-full"><Plus className="size-4" />إضافة قسم جديد</Button>

      {/* Enforcement */}
      <div className="rounded-[22px] border bg-card p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-primary" />الإلزام</div>
        <label className="flex items-start gap-2.5 rounded-[18px] border bg-background/60 p-3 cursor-pointer">
          <input type="checkbox" checked={enforceRead} onChange={(e) => { setEnforceRead(e.target.checked); touch(); }} className="mt-0.5 size-4 accent-[hsl(var(--primary))]" />
          <span className="text-[13px] leading-relaxed">
            <b>منع الإنشاء أو التعديل عبر MCP قبل قراءة الإصدار الحالي من القواعد.</b>
            <br />إن حاول الذكاء الاصطناعي العمل دون قراءته يُرفض الطلب برسالة تطلب قراءته أولاً. يُنصح بإبقائه مفعّلاً.
          </span>
        </label>
        <label className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          <span className="font-semibold">صلاحية القراءة (بالساعات)</span>
          <Input type="number" min={1} max={168} value={readHours} onChange={(e) => { setReadHours(Number(e.target.value) || 24); touch(); }} className="w-20" />
          <span className="text-muted-foreground">بعدها يقرأ الذكاء الاصطناعي القواعد من جديد. الافتراضي 24، من 1 إلى 168.</span>
        </label>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={doSave} disabled={pending || !dirty}><Save className="size-4" />{pending ? "جارٍ الحفظ…" : "احفظ كنسخة جديدة"}</Button>
        <Dialog>
          <DialogTrigger asChild>
            <Button type="button" variant="secondary"><Eye className="size-4" />شوف وش يقرا</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>شوف وش يقرا</DialogTitle>
              <DialogDescription>النصّ المُجمّع من القواعد المفعّلة، كما تصل إلى الذكاء الاصطناعي عبر <code className="font-mono">{toolName}</code>.</DialogDescription>
            </DialogHeader>
            {previewTabs ? (
              <TabsLite tabs={previewTabs.map((t) => ({ key: t.key, label: t.label, content: <PreviewText text={compile(previewGuide, noun, t.channel)} /> }))} />
            ) : (
              <PreviewText text={compile(previewGuide, noun)} />
            )}
          </DialogContent>
        </Dialog>
        {dirty ? <span className="text-[13px] text-amber-800 dark:text-amber-300">تغييرات غير محفوظة — المعاينة تعكسها، لكن الذكاء الاصطناعي لا يراها حتى تحفظ.</span> : null}
      </div>

      {/* Version history */}
      {initial.history.length ? (
        <div className="rounded-[22px] border bg-card p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><History className="size-4 text-primary" />النسخ السابقة</div>
          <ul className="divide-y text-[13px]">
            {initial.history.map((h) => (
              <li key={h.version} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex size-6 items-center justify-center rounded-md bg-muted font-bold tabular-nums">{h.version}</span>
                  <span className="text-muted-foreground">{formatDateTime(h.savedAt)}</span>
                  {h.savedBy ? <span className="text-muted-foreground" dir="ltr">· {h.savedBy}</span> : null}
                </div>
                <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setConfirm({ title: `استرجاع الإصدار ${h.version}`, consequence: "يصبح محتوى هذا الإصدار هي القواعد المعتمدة كإصدار جديد فوراً، ويقرؤها الذكاء الاصطناعي من الآن. الإصدار الحالي يبقى في السجل.", run: () => start(() => restore(h.version)) })} className="min-h-11 text-primary"><RotateCcw className="size-3.5" />استرجاع</Button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] text-muted-foreground">لا يُحذف أي إصدار. الاسترجاع يحفظ نسخة جديدة من محتوى الإصدار المختار.</p>
        </div>
      ) : null}
    </div>
  );
}

function IconBtn({ children, title, onClick, disabled, danger }: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled}
      className={cn("inline-flex size-11 items-center justify-center rounded-[14px] border transition-all disabled:opacity-30 disabled:pointer-events-none",
        danger ? "text-red-500 hover:bg-red-50 hover:border-red-300 dark:hover:bg-red-950/40" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
      {children}
    </button>
  );
}

function PreviewText({ text }: { text: string }) {
  return (
    <pre dir="auto" className="mt-2 max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-[18px] bg-muted/50 p-3 text-[13px] leading-relaxed">
      {text || "ما فيه قواعد شغالة للحين."}
    </pre>
  );
}
