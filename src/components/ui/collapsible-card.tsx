import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";

/** A Card whose body collapses behind its title (native <details>, no JS).
 *  Use for secondary sections to calm dense pages. */
export function CollapsibleCard({
  title,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <details open={defaultOpen} className="group">
        <summary className="flex min-h-11 items-center justify-between gap-2 p-5 cursor-pointer list-none select-none hover:bg-accent/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50">
          <span className="flex items-center gap-2 text-[15px] font-extrabold leading-tight [&_svg]:text-[#046077] dark:[&_svg]:text-teal-300">{icon}{title}</span>
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-5 pb-5">{children}</div>
      </details>
    </Card>
  );
}
