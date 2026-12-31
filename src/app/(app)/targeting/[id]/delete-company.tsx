"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { deleteCompanyAction } from "@/lib/actions/companies";

export function DeleteCompany({ id, redirectTo, trigger }: { id: string; redirectTo?: string; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" aria-label="حذف">
            <Trash2 className="size-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>حذف العميل المحتمل</DialogTitle>
          <DialogDescription>ينحذف العميل المحتمل وجهات اتصاله وفرصه نهائياً. ما تقدر ترجع بعد الحذف.</DialogDescription>
        </DialogHeader>
        <form action={deleteCompanyAction} className="flex gap-2 justify-start">
          <input type="hidden" name="id" value={id} />
          {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
          <Button type="submit" variant="destructive">نعم، احذف</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
