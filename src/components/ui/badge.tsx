import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "num inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-xs font-bold leading-snug ring-1 ring-inset",
  {
    variants: {
      variant: {
        default: "bg-primary/10 text-primary ring-primary/15",
        secondary: "bg-secondary text-secondary-foreground ring-border",
        outline: "text-foreground ring-border",
        success: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20",
        warning: "bg-amber-500/12 text-amber-800 dark:text-amber-300 ring-amber-500/20",
        danger: "bg-destructive/12 text-destructive ring-destructive/20",
        info: "bg-sky-500/12 text-sky-700 dark:text-sky-300 ring-sky-500/20",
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
