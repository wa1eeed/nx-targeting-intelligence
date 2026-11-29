"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

type Offering = { name: string; description: string };

export function OfferingsEditor({ initial }: { initial: Offering[] }) {
  const [rows, setRows] = useState<Offering[]>(
    initial.length ? initial : [{ name: "", description: "" }],
  );

  const update = (i: number, patch: Partial<Offering>) =>
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  const add = () => setRows((r) => [...r, { name: "", description: "" }]);
  const remove = (i: number) => setRows((r) => r.filter((_, idx) => idx !== i));

  // Only keep rows that have a name; serialize for the form submit.
  const clean = rows.filter((r) => r.name.trim());

  return (
    <div className="space-y-3">
      <input type="hidden" name="offerings" value={JSON.stringify(clean)} />
      {rows.map((row, i) => (
        <div key={i} className="rounded-lg border border-border p-3 space-y-2 relative">
          <div className="flex items-center gap-2">
            <Input
              value={row.name}
              onChange={(e) => update(i, { name: e.target.value })}
              placeholder="اسم الخدمة / المنتج"
              className="font-medium"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => remove(i)}
              aria-label="حذف"
              className="shrink-0 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
          <Textarea
            value={row.description}
            onChange={(e) => update(i, { description: e.target.value })}
            rows={3}
            placeholder="وصف حر: ماذا يقدّم، لمن يناسب، الأسعار/الباقات، أي ملاحظات معتمدة…"
          />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={add}>
        <Plus className="size-4" />
        إضافة عرض
      </Button>
      <p className="text-xs text-muted-foreground leading-relaxed">
        قائمة مرنة لكل ما تقدّمه NX. اكتب كل خدمة أو منتج بوصفٍ حرّ يشمل السعر والفئة المناسبة. يقرأها
        Claude كمرجع عند الاستهداف وإعداد المراسلات.
      </p>
    </div>
  );
}
