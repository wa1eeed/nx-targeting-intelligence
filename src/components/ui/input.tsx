"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-11 w-full rounded-[10px] border border-input bg-card px-3.5 py-1 text-base sm:text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[80px] w-full rounded-[10px] border border-input bg-card px-3.5 py-2.5 text-base sm:text-sm leading-relaxed shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-bold leading-snug", className)} {...props} />;
}

/** Field with an inline self-guided hint under the control. */
export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  // Wave 7: every Field label is programmatically linked to its control.
  // Explicit htmlFor wins; otherwise an id is generated and injected into
  // the single child control (unless it already carries one).
  const autoId = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  let control = children;
  let linkedId = htmlFor;
  if (!linkedId && React.isValidElement(children)) {
    const child = children as React.ReactElement<{ id?: string }>;
    if (child.props.id) {
      linkedId = child.props.id;
    } else if (typeof child.type === "string" || child.type === Input || child.type === Textarea || child.type === Select) {
      linkedId = `field-${autoId}`;
      control = React.cloneElement(child, { id: linkedId });
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={linkedId}>{label}</Label>
      {control}
      {hint ? <p className="text-xs text-muted-foreground leading-relaxed">{hint}</p> : null}
    </div>
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "flex h-11 w-full rounded-[10px] border border-input bg-card ps-3.5 pe-9 py-1 text-base sm:text-sm shadow-xs focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25",
        className,
      )}
      {...props}
    />
  );
}
