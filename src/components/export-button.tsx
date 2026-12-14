import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Downloads a CSV from /api/export/[kind]. A plain anchor (GET download) — no client JS. */
export function ExportButton({ kind, label = "تصدير CSV" }: { kind: "opportunities" | "deals" | "companies"; label?: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={`/api/export/${kind}`} download>
        <Download className="size-4" />
        {label}
      </a>
    </Button>
  );
}
