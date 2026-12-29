"use client";
import { useEffect, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, LogOut, Moon, Sun, AlertTriangle } from "lucide-react";
import { useTheme } from "next-themes";
import { logoutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const item =
  "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-right text-sm font-medium transition-colors hover:bg-accent focus:bg-accent focus:outline-none data-[highlighted]:bg-accent";

/**
 * One account menu in the topbar (owner verdict 2026-12-29): email,
 * appearance, and logout live here instead of scattered topbar items.
 * Logout still confirms first, with the same copy as before.
 */
export function AccountMenu({ email }: { email: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  useEffect(() => setMounted(true), []);

  const dark = mounted && resolvedTheme === "dark";
  const initial = (email.trim()[0] ?? "؟").toUpperCase();

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="قائمة الحساب"
            className="inline-flex h-11 items-center gap-1.5 rounded-[10px] px-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground"
              dir="ltr"
            >
              {initial}
            </span>
            <ChevronDown aria-hidden className="size-4" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-50 w-64 rounded-xl border border-border bg-card p-1.5 shadow-pop animate-in data-[state=open]:fade-in-0"
          >
            <div className="px-2.5 py-2">
              <div className="text-xs font-semibold text-muted-foreground">مسجل دخولك بـ</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm font-medium" dir="ltr">
                <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span className="truncate">{email}</span>
              </div>
            </div>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item
              className={item}
              onSelect={() => setTheme(dark ? "light" : "dark")}
            >
              {dark ? <Sun aria-hidden className="size-5 text-primary" /> : <Moon aria-hidden className="size-5 text-primary" />}
              {dark ? "الوضع النهاري" : "الوضع الليلي"}
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item
              className={item}
              onSelect={() => setConfirmLogout(true)}
            >
              <LogOut aria-hidden className="size-5 text-primary" />
              تسجيل الخروج
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Dialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>تسجيل الخروج</DialogTitle>
            <DialogDescription className="sr-only">
              تأكيد تسجيل الخروج من المنصة
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-amber-700 dark:text-amber-300">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <span className="font-semibold">ما سيحدث: </span>
              تخرج من المنصة وتحتاج تسجيل الدخول من جديد. العمل المجدول يستمر كما هو.
            </span>
          </div>
          <form
            action={async () => {
              await logoutAction();
              setConfirmLogout(false);
            }}
            className="flex justify-start gap-2 pt-1"
          >
            <Button type="submit" className="min-h-11">نعم، سجّل الخروج</Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirmLogout(false)}>
              إلغاء
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
