import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-tight ring-1 ring-inset",
  {
    variants: {
      variant: {
        default: "bg-primary/10 text-primary ring-primary/15",
        secondary: "bg-secondary text-secondary-foreground ring-border",
        outline: "text-foreground ring-border",
        success: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-emerald-500/20",
        warning: "bg-amber-500/12 text-amber-600 dark:text-amber-400 ring-amber-500/20",
        danger: "bg-destructive/12 text-destructive ring-destructive/20",
        info: "bg-sky-500/12 text-sky-600 dark:text-sky-400 ring-sky-500/20",
        muted: "bg-muted text-muted-foreground ring-border/60",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
