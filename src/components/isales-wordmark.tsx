import { cn } from "@/lib/utils";

/** iSales wordmark (owner 2026-12-31): refined typography only — a teal-blue
 *  gradient «i» against a quieter «Sales», tight tracking, one small teal
 *  dot as the distinctive accent. No subtitle text anywhere; the tenant
 *  identity lives in the logo mark beside it and in settings, never as a
 *  second line under the product name. `iconOnly` is the collapsed/narrow
 *  state: the gradient «i» + dot alone, same accessible name. */
export function IsalesWordmark({
  className,
  tone = "auto",
  iconOnly = false,
}: {
  className?: string;
  /** auto follows the theme; light is for dark brand panels. */
  tone?: "auto" | "light";
  iconOnly?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label="iSales"
      dir="ltr"
      className={cn("inline-flex select-none items-baseline leading-none tracking-[-0.02em]", className)}
    >
      <span
        aria-hidden
        className={cn(
          "bg-gradient-to-br bg-clip-text font-extrabold text-transparent",
          tone === "light" ? "from-teal-300 to-sky-400" : "from-teal-500 to-sky-700 dark:from-teal-300 dark:to-sky-400",
        )}
      >
        i
      </span>
      {!iconOnly ? (
        <span aria-hidden className={cn("font-semibold", tone === "light" ? "text-white" : "text-foreground")}>
          Sales
        </span>
      ) : null}
      <span
        aria-hidden
        className={cn(
          "ms-[0.14em] inline-block size-[0.22em] shrink-0 self-end rounded-full",
          tone === "light" ? "bg-teal-300" : "bg-teal-500 dark:bg-teal-300",
        )}
      />
    </span>
  );
}
