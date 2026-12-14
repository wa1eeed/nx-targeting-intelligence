"use client";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "./dialog";
import { Button } from "./button";

/** CRM-style confirm dialog for a server-action. Shows the action, a plain-language
 *  **"ما سيحدث"** (what happens on confirm) box, and Confirm / Cancel — so no
 *  consequential action fires on a single stray click. Pass the server action, any
 *  hidden form fields, and the trigger element. */
export function ConfirmAction({
  action,
  fields = {},
  title,
  description,
  consequence,
  confirmLabel = "تأكيد",
  variant = "default",
  trigger,
}: {
  action: (fd: FormData) => Promise<unknown> | unknown;
  fields?: Record<string, string>;
  title: string;
  description?: string;
  /** Plain-language "what will happen" — highlighted so the user reads it. */
  consequence?: string;
  confirmLabel?: string;
  variant?: "default" | "destructive";
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {consequence ? (
          <div
            className={
              variant === "destructive"
                ? "flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-destructive"
                : "flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-amber-700 dark:text-amber-300"
            }
          >
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span>
              <span className="font-semibold">ما سيحدث: </span>
              {consequence}
            </span>
          </div>
        ) : null}
        <form action={async (fd) => { await action(fd); setOpen(false); }} className="flex justify-start gap-2 pt-1">
          {Object.entries(fields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <Button type="submit" variant={variant === "destructive" ? "destructive" : "default"}>{confirmLabel}</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
