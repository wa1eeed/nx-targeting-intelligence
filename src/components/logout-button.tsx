"use client";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";

/** Wave 6: logout confirms first (it sat icon-only beside theme/bell). */
export function LogoutButton() {
  return (
    <ConfirmAction
      action={logoutAction}
      title="تسجيل الخروج"
      consequence="تخرج من المنصة وتحتاج تسجيل الدخول من جديد. العمل المجدول يستمر كما هو."
      confirmLabel="نعم، سجّل الخروج"
      trigger={
        <Button variant="ghost" size="icon" type="button" aria-label="تسجيل الخروج" title="تسجيل الخروج">
          <LogOut />
        </Button>
      }
    />
  );
}
