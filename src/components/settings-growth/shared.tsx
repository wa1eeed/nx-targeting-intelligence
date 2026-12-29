"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export type Msg = { kind: "ok" | "error" | "info"; text: string } | null;

/** Inline success/error/info notice — every action in these panels reports
 *  its result here, never silently. */
export function Notice({ msg }: { msg: Msg }) {
  if (!msg) return null;
  const tone =
    msg.kind === "ok"
      ? "border-emerald-500/35 bg-emerald-500/[0.07] text-emerald-800 dark:text-emerald-200"
      : msg.kind === "error"
        ? "border-destructive/35 bg-destructive/[0.06] text-destructive"
        : "border-sky-500/35 bg-sky-500/[0.07] text-sky-800 dark:text-sky-200";
  const Icon = msg.kind === "ok" ? CheckCircle2 : msg.kind === "error" ? AlertTriangle : Info;
  return (
    <p role={msg.kind === "error" ? "alert" : "status"} className={cn("flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold leading-relaxed", tone)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0 break-words">{msg.text}</span>
    </p>
  );
}

export function Empty({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border px-4 py-8 text-center">
      <p className="text-sm font-bold">{title}</p>
      {desc ? <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-muted-foreground">{desc}</p> : null}
    </div>
  );
}

/** Run a server action, show its Arabic result, refresh server data. */
export function usePanelAction() {
  const router = useRouter();
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<any>, okText?: string | ((res: any) => string)) => {
    setMsg(null);
    start(async () => {
      try {
        const res = await fn();
        if (res && res.ok === false) {
          setMsg({ kind: "error", text: res.error || res.detail || "ما تمت العملية — راجِع البيانات وحاول مرة ثانية." });
        } else {
          const text = typeof okText === "function" ? okText(res) : okText || res?.detail || "تم.";
          setMsg({ kind: "ok", text });
          router.refresh();
        }
        return res;
      } catch {
        setMsg({ kind: "error", text: "صار خطأ غير متوقع — حدّث الصفحة وحاول مرة ثانية." });
        return null;
      }
    });
  };
  return { msg, setMsg, pending, run };
}

export function fmtDateTime(v: string | Date | null | undefined): string {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: "Asia/Riyadh", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  }).format(d);
}

export function fmtDate(v: string | Date | null | undefined): string {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-SA", { timeZone: "Asia/Riyadh", day: "numeric", month: "short", year: "numeric" }).format(d);
}

export const num = (n: number) => n.toLocaleString("ar-SA");

/** Labelled on/off switch row (44px target, real checkbox semantics). */
export function SwitchRow({
  label, desc, checked, onChange, disabled,
}: {
  label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border/70 px-3.5 py-2.5", disabled && "cursor-not-allowed opacity-60")}>
      <input
        type="checkbox" checked={checked} disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 shrink-0 accent-[hsl(var(--primary))]"
      />
      <span className="min-w-0">
        <span className="block text-sm font-bold leading-snug">{label}</span>
        {desc ? <span className="block text-[13px] leading-relaxed text-muted-foreground">{desc}</span> : null}
      </span>
      <span className={cn("ms-auto shrink-0 rounded-md px-2 py-0.5 text-[13px] font-bold ring-1 ring-inset",
        checked ? "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300" : "bg-muted text-muted-foreground ring-border")}>
        {checked ? "مفعّل" : "موقوف"}
      </span>
    </label>
  );
}

/** Secret input: shows masked state only; empty = keep stored secret. */
export function SecretField({
  label, hint, value, onChange, configured, masked, placeholder,
}: {
  label: string; hint?: string; value: string; onChange: (v: string) => void;
  configured?: boolean; masked?: string; placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium leading-none">
        {label}{" "}
        {configured ? (
          <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[13px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-300">
            محفوظ {masked ? <span dir="ltr" className="font-mono">{masked}</span> : ""}
          </span>
        ) : (
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[13px] font-bold text-muted-foreground ring-1 ring-inset ring-border">غير مضبوط</span>
        )}
      </label>
      <input
        type="password" value={value} onChange={(e) => onChange(e.target.value)} dir="ltr" autoComplete="off"
        placeholder={configured ? "اتركه فاضياً للإبقاء على المحفوظ" : placeholder || "الصق المفتاح هنا"}
        className="flex h-11 w-full rounded-xl border border-border/80 bg-background px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 sm:text-sm"
      />
      {hint ? <p className="text-[13px] leading-relaxed text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
